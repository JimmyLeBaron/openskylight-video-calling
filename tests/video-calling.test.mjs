import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
import { createRequire } from 'node:module'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const mainPath = join(root, 'dist/bundle/main.js')

function loadMainBundle() {
  const code = readFileSync(mainPath, 'utf8')
  const extRequire = createRequire(mainPath)
  const mod = { exports: {} }
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', code)
  fn(extRequire, mod, mod.exports, mainPath, dirname(mainPath))
  return mod.exports
}

const { activate } = loadMainBundle()

async function loadPureModules() {
  const req = createRequire(import.meta.url)
  const esbuild = req(resolve(root, '../OpenSkyLight/node_modules/esbuild'))
  const callingOut = await esbuild.build({
    entryPoints: [join(root, 'src/shared/calling.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false
  })
  const runtimeOut = await esbuild.build({
    entryPoints: [join(root, 'src/main/runtime.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false
  })
  const runCjs = (code) => {
    const mod = { exports: {} }
    const fn = new Function('require', 'module', 'exports', code)
    fn(req, mod, mod.exports)
    return mod.exports
  }
  return {
    calling: runCjs(callingOut.outputFiles[0].text),
    runtime: runCjs(runtimeOut.outputFiles[0].text)
  }
}

function makeCtx(opts = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), 'vc-test-'))
  const store = {}
  const handlers = new Map()
  let sleeping = Boolean(opts.sleeping)
  let unlocked = opts.unlocked ?? true
  let wakeCount = 0

  const ctx = {
    id: 'video-calling',
    dataDir,
    settings: {
      get: (k, f) => (k in store ? store[k] : f),
      set: (k, v) => {
        store[k] = v
      },
      getAll: () => ({ ...store })
    },
    ipc: {
      handle: (method, handler, hOpts) => {
        handlers.set(method, { handler, companion: Boolean(hOpts?.companion) })
      }
    },
    kiosk: {
      isSleeping: () => sleeping,
      wakeScreensaver: () => {
        wakeCount++
      }
    },
    auth: {
      pinSet: () => true,
      isUnlocked: () => unlocked,
      assertUnlocked: () => {
        if (!unlocked) throw new Error('PIN required')
      }
    },
    broadcast: () => {},
    log: () => {}
  }

  const dispose = activate(ctx)

  const invoke = async (method, payload, caller = 'kiosk') => {
    const entry = handlers.get(method)
    assert.ok(entry, `Missing handler ${method}`)
    if (caller === 'companion' && !entry.companion) {
      throw new Error(`Handler ${method} not exposed to companion`)
    }
    return entry.handler(payload, caller)
  }

  return {
    invoke,
    setSleeping: (s) => {
      sleeping = s
    },
    setUnlocked: (u) => {
      unlocked = u
    },
    getWakeCount: () => wakeCount,
    cleanup: () => {
      dispose?.()
      rmSync(dataDir, { recursive: true, force: true })
    }
  }
}

describe('video-calling pure helpers', () => {
  it('builds OpenBubbles and PWA launch targets accurately', async () => {
    const { calling } = await loadPureModules()
    assert.equal(calling.providerSupportsAudio('facetime'), true)
    assert.equal(calling.providerSupportsAudio('messenger'), true)
    assert.equal(calling.providerSupportsAudio('meet'), false)

    assert.deepEqual(calling.buildLaunchTarget('facetime', 'audio'), {
      kind: 'openbubbles',
      provider: 'facetime',
      mode: 'audio'
    })

    assert.deepEqual(calling.buildLaunchTarget('meet'), {
      kind: 'pwa',
      provider: 'meet',
      url: 'https://meet.google.com/calling',
      mode: 'video'
    })

    assert.deepEqual(calling.buildLaunchTarget('messenger', 'video'), {
      kind: 'pwa',
      provider: 'messenger',
      url: 'https://www.messenger.com/',
      mode: 'video'
    })
  })

  it('detects installed Chromium PWA desktop files', async () => {
    const { runtime } = await loadPureModules()
    const dir = mkdtempSync(join(tmpdir(), 'vc-pwa-'))
    try {
      writeFileSync(
        join(dir, 'chrome-testmeetid1234567890-Default.desktop'),
        [
          '[Desktop Entry]',
          'Version=1.0',
          'Type=Application',
          'Name=Google Meet',
          'Exec=/usr/bin/chromium --profile-directory=Default --app-id=testmeetid1234567890',
          'StartupWMClass=crx_testmeetid1234567890'
        ].join('\n'),
        'utf8'
      )

      const meet = runtime.detectInstalledChromiumPwa('meet', dir)
      assert.equal(meet?.appId, 'testmeetid1234567890')
      assert.equal(meet?.profile, 'Default')
      assert.equal(meet?.wmClass, 'crx_testmeetid1234567890')
      assert.equal(runtime.detectInstalledChromiumPwa('messenger', dir), null)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('parses incoming call notifications and ignores regular chat messages', async () => {
    const { calling, runtime } = await loadPureModules()
    const allEnabled = { facetime: true, meet: true, messenger: true }

    const ft = calling.parseIncomingNotification(
      { appName: 'OpenBubbles', summary: 'Grandma', body: 'Incoming FaceTime Video call' },
      allEnabled
    )
    assert.equal(ft?.provider, 'facetime')
    assert.equal(ft?.callerName, 'Grandma')

    const msgChat = calling.parseIncomingNotification(
      { appName: 'Chromium', summary: 'Messenger', body: 'Hey, are you free for dinner?' },
      allEnabled
    )
    assert.equal(msgChat, null)

    const meetCall = calling.parseIncomingNotification(
      { appName: 'Chromium', summary: 'Google Meet', body: 'Uncle Bob is calling you' },
      allEnabled
    )
    assert.equal(meetCall?.provider, 'meet')
    assert.equal(meetCall?.callerName, 'Uncle Bob')

    const events = []
    const parser = runtime.createDbusNotifyParser((e) => events.push(e))
    parser.feed(
      [
        'method call time=1.0 sender=:1.5 -> destination=:1.2 interface=org.freedesktop.Notifications; member=Notify',
        '   string "OpenBubbles"',
        '   uint32 0',
        '   string ""',
        '   string "Grandma"',
        '   string "Incoming FaceTime Video call"',
        'method return time=1.1 sender=:1.2'
      ].join('\n')
    )
    parser.end()
    assert.equal(events.length, 1)
    assert.equal(events[0].appName, 'OpenBubbles')
  })
})

describe('video-calling extension main bundle', () => {
  it('enforces Parent PIN for kiosk settings edits while allowing companion edits', async () => {
    const env = makeCtx({ unlocked: false })
    try {
      await assert.rejects(
        () => env.invoke('settings:update', { incomingCallsEnabled: false }, 'kiosk'),
        /PIN required/
      )
      const updated = await env.invoke(
        'settings:update',
        { incomingCallsEnabled: false, enabledServices: { meet: false } },
        'companion'
      )
      assert.equal(updated.incomingCallsEnabled, false)
      assert.equal(updated.enabledServices.meet, false)
      assert.equal(updated.enabledServices.facetime, true)

      env.setUnlocked(true)
      const kioskUpdated = await env.invoke('settings:update', { enabledServices: { meet: true } }, 'kiosk')
      assert.equal(kioskUpdated.enabledServices.meet, true)
    } finally {
      env.cleanup()
    }
  })

  it('rejects launching disabled services and reports readiness status', async () => {
    const env = makeCtx()
    try {
      await env.invoke('settings:update', { incomingCallsEnabled: false, enabledServices: { messenger: false } }, 'companion')
      await assert.rejects(
        () => env.invoke('call:openApp', { provider: 'messenger' }, 'kiosk'),
        /disabled/i
      )
      const status = await env.invoke('services:getStatus', undefined, 'kiosk')
      assert.equal(status.enabledServices.messenger, false)
      assert.equal(status.services.length, 3)
    } finally {
      env.cleanup()
    }
  })

  it('wakes screensaver on incoming call and suppresses calls during sleep schedule', async () => {
    const env = makeCtx({ sleeping: false })
    try {
      await env.invoke('settings:update', { incomingCallsEnabled: false }, 'companion')
      await env.invoke('incoming:simulate', { provider: 'facetime', callerName: 'Grandma' }, 'kiosk')
      assert.equal(env.getWakeCount(), 1)
      assert.equal((await env.invoke('incoming:getActive', undefined, 'kiosk')).provider, 'facetime')

      await env.invoke('incoming:dismiss', undefined, 'kiosk')
      assert.equal(await env.invoke('incoming:getActive', undefined, 'kiosk'), null)

      env.setSleeping(true)
      const wakesBefore = env.getWakeCount()
      await env.invoke('incoming:simulate', { provider: 'meet', callerName: 'Uncle Bob' }, 'kiosk')
      assert.equal(await env.invoke('incoming:getActive', undefined, 'kiosk'), null)
      assert.equal(env.getWakeCount(), wakesBefore)
    } finally {
      env.cleanup()
    }
  })
})
