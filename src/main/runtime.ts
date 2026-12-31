import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { buildLaunchTarget, type DesktopNotificationEvent } from '../shared/calling'
import { PROVIDER_META, type CallProvider, type ServiceReadinessDto } from '../shared/types'

const execFileAsync = promisify(execFile)

export interface InstalledChromiumPwa {
  appId: string
  profile: string
  wmClass: string
  name: string
  desktopFile: string
}

export function parseChromiumPwaDesktop(content: string, desktopFile: string): InstalledChromiumPwa | null {
  const nameMatch = /^Name=(.+)$/m.exec(content)
  const execMatch = /^Exec=(.+)$/m.exec(content)
  const wmMatch = /^StartupWMClass=(.+)$/m.exec(content)
  if (!execMatch) return null
  const execLine = execMatch[1]
  const appIdMatch = /--app-id=([a-z0-9]+)/i.exec(execLine)
  if (!appIdMatch) return null
  const profileMatch = /--profile-directory=([^\s]+)/i.exec(execLine)
  const appId = appIdMatch[1]
  return {
    appId,
    profile: profileMatch ? profileMatch[1].replace(/^["']|["']$/g, '') : 'Default',
    wmClass: wmMatch ? wmMatch[1].trim() : `crx_${appId}`,
    name: nameMatch ? nameMatch[1].trim() : desktopFile,
    desktopFile
  }
}

export function detectInstalledChromiumPwa(
  provider: 'meet' | 'messenger',
  appsDir: string = join(homedir(), '.local', 'share', 'applications')
): InstalledChromiumPwa | null {
  if (!existsSync(appsDir)) return null
  let files: string[]
  try {
    files = readdirSync(appsDir).filter((f) => /^chrome-.*\.desktop$/i.test(f))
  } catch {
    return null
  }
  const needle = provider === 'meet' ? /\b(google\s+meet|meet)\b/i : /\bmessenger\b/i
  for (const file of files) {
    try {
      const content = readFileSync(join(appsDir, file), 'utf8')
      const parsed = parseChromiumPwaDesktop(content, file)
      if (!parsed) continue
      if (needle.test(parsed.name)) return parsed
    } catch {
      // skip unreadable desktop file
    }
  }
  return null
}

function getRaiseFlagPath(): string {
  const runtimeDir =
    process.env.XDG_RUNTIME_DIR || (typeof process.getuid === 'function' ? `/run/user/${process.getuid()}` : '')
  if (runtimeDir) return join(runtimeDir, 'raise-waydroid')
  return '/tmp/raise-waydroid'
}

export function raiseExternalWindow(target: string): void {
  if (process.platform !== 'linux') return
  try {
    const flagPath = getRaiseFlagPath()
    writeFileSync(flagPath, `${target}\n`, 'utf8')
  } catch {
    // Non-fatal on desktops without the kiosk window-raise watcher
  }
}

async function isProcessRunning(pattern: string): Promise<boolean> {
  if (process.platform !== 'linux') return false
  try {
    const { stdout } = await execFileAsync('pgrep', ['-f', pattern], { timeout: 2000 })
    return stdout.trim().length > 0
  } catch {
    return false
  }
}

async function commandExists(cmd: string): Promise<boolean> {
  try {
    await execFileAsync('which', [cmd], { timeout: 2000 })
    return true
  } catch {
    return false
  }
}

function getChromiumBinary(): string | null {
  for (const candidate of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

function spawnDetached(cmd: string, args: string[]): void {
  const child = spawn(cmd, args, {
    detached: true,
    stdio: 'ignore',
    env: { ...process.env }
  })
  child.on('error', () => {
    // Ignore spawn errors in detached launchers
  })
  child.unref()
}

export async function launchCallingService(provider: CallProvider): Promise<{ launched: boolean; target: string }> {
  const spec = buildLaunchTarget(provider)
  if (process.platform !== 'linux') {
    return { launched: false, target: spec.kind }
  }

  if (spec.kind === 'openbubbles') {
    const running = await isProcessRunning('app\\.openbubbles\\.OpenBubbles|openbubbles')
    if (!running) {
      spawnDetached('flatpak', ['run', 'app.openbubbles.OpenBubbles'])
      await new Promise((r) => setTimeout(r, 400))
    }
    raiseExternalWindow('openbubbles')
    return { launched: true, target: 'openbubbles' }
  }

  const bin = getChromiumBinary()
  if (!bin) {
    throw new Error('Chromium browser is not installed')
  }

  const webProvider = provider as 'meet' | 'messenger'
  const pwa = detectInstalledChromiumPwa(webProvider)
  if (pwa) {
    const pwaRunning = await isProcessRunning(`--app-id=${pwa.appId}`)
    if (!pwaRunning) {
      spawnDetached(bin, [`--profile-directory=${pwa.profile}`, `--app-id=${pwa.appId}`])
      await new Promise((r) => setTimeout(r, 350))
    }
    raiseExternalWindow(pwa.appId)
    return { launched: true, target: pwa.appId }
  }

  const url = spec.url ?? (webProvider === 'meet' ? 'https://meet.google.com/calling' : 'https://www.messenger.com/')
  spawnDetached(bin, [`--profile-directory=Default`, `--app=${url}`])
  await new Promise((r) => setTimeout(r, 350))
  raiseExternalWindow(webProvider === 'meet' ? 'meet' : 'messenger')
  return { launched: true, target: url }
}

export async function launchServiceSetup(provider: CallProvider): Promise<{ launched: boolean; target: string }> {
  return launchCallingService(provider)
}

export async function probeServiceReadiness(): Promise<{
  cameraAvailable: boolean
  services: ServiceReadinessDto[]
}> {
  if (process.platform !== 'linux') {
    return {
      cameraAvailable: false,
      services: [
        {
          provider: 'facetime',
          label: PROVIDER_META.facetime.label,
          installed: false,
          configured: false,
          running: false,
          detail: 'Linux kiosk runtime required'
        },
        {
          provider: 'meet',
          label: PROVIDER_META.meet.label,
          installed: false,
          configured: false,
          running: false,
          detail: 'Linux kiosk runtime required'
        },
        {
          provider: 'messenger',
          label: PROVIDER_META.messenger.label,
          installed: false,
          configured: false,
          running: false,
          detail: 'Linux kiosk runtime required'
        }
      ]
    }
  }

  const cameraAvailable = existsSync('/dev/video0')
  const home = homedir()

  // OpenBubbles check
  let obInstalled = false
  if (await commandExists('flatpak')) {
    try {
      await execFileAsync('flatpak', ['info', 'app.openbubbles.OpenBubbles'], { timeout: 3000 })
      obInstalled = true
    } catch {
      obInstalled = false
    }
  }
  const obRunning = obInstalled ? await isProcessRunning('app\\.openbubbles\\.OpenBubbles') : false
  const obDataRoot = join(home, '.var', 'app', 'app.openbubbles.OpenBubbles', 'data')
  const obConfigured = existsSync(obDataRoot)

  // Chromium & installed PWAs
  const chromeBin = getChromiumBinary()
  const chromeInstalled = chromeBin !== null
  const chromeProfile =
    existsSync(join(home, '.config', 'chromium', 'Default')) ||
    existsSync(join(home, '.config', 'google-chrome', 'Default'))
  const chromeRunning = chromeInstalled ? await isProcessRunning('(chromium|chrome)($| )') : false

  const meetPwa = chromeInstalled ? detectInstalledChromiumPwa('meet') : null
  const meetRunning = meetPwa ? await isProcessRunning(`--app-id=${meetPwa.appId}`) : chromeRunning

  const msgPwa = chromeInstalled ? detectInstalledChromiumPwa('messenger') : null
  const msgRunning = msgPwa ? await isProcessRunning(`--app-id=${msgPwa.appId}`) : chromeRunning

  return {
    cameraAvailable,
    services: [
      {
        provider: 'facetime',
        label: PROVIDER_META.facetime.label,
        installed: obInstalled,
        configured: obConfigured,
        running: obRunning,
        detail: !obInstalled
          ? 'Flatpak not installed'
          : obRunning
            ? 'Running & ready'
            : obConfigured
              ? 'Setup found · starts on call'
              : 'Needs Apple Account sign-in'
      },
      {
        provider: 'meet',
        label: PROVIDER_META.meet.label,
        installed: chromeInstalled,
        configured: Boolean(meetPwa || chromeProfile),
        running: meetRunning,
        detail: !chromeInstalled
          ? 'Chromium not installed'
          : meetPwa
            ? meetRunning
              ? 'Web app running'
              : 'Web app installed'
            : 'App mode ready (Chromium)'
      },
      {
        provider: 'messenger',
        label: PROVIDER_META.messenger.label,
        installed: chromeInstalled,
        configured: Boolean(msgPwa || chromeProfile),
        running: msgRunning,
        detail: !chromeInstalled
          ? 'Chromium not installed'
          : msgPwa
            ? msgRunning
              ? 'Web app running'
              : 'Web app installed'
            : 'App mode ready (Chromium)'
      }
    ]
  }
}

/**
 * Parses streamed `dbus-monitor --session` output for
 * `org.freedesktop.Notifications.Notify` calls and emits structured events.
 */
export function createDbusNotifyParser(onNotify: (event: DesktopNotificationEvent) => void) {
  let inNotify = false
  let strings: string[] = []

  function flush(): void {
    if (inNotify && strings.length >= 4) {
      onNotify({
        appName: strings[0] ?? '',
        summary: strings[2] ?? '',
        body: strings[3] ?? ''
      })
    }
    inNotify = false
    strings = []
  }

  return {
    feed(chunk: string): void {
      const lines = chunk.split(/\r?\n/)
      for (const line of lines) {
        if (line.includes('interface=org.freedesktop.Notifications; member=Notify')) {
          flush()
          inNotify = true
          strings = []
          continue
        }
        if (line.startsWith('method call ') || line.startsWith('signal ') || line.startsWith('method return ')) {
          flush()
          continue
        }
        if (!inNotify) continue
        const m = /^\s*string\s+"((?:\\.|[^"\\])*)"\s*$/.exec(line)
        if (m) {
          try {
            strings.push(JSON.parse(`"${m[1]}"`) as string)
          } catch {
            strings.push(m[1])
          }
        }
      }
    },
    end(): void {
      flush()
    }
  }
}

export function createNotificationMonitor(opts: {
  onNotify: (event: DesktopNotificationEvent) => void
  log?: (...args: unknown[]) => void
}) {
  let proc: ChildProcess | null = null
  let active = false
  let buffer = ''

  function start(): void {
    if (proc || process.platform !== 'linux') return
    try {
      mkdirSync(join(process.env.XDG_RUNTIME_DIR || '/tmp'), { recursive: true })
    } catch {
      // ignore
    }
    const parser = createDbusNotifyParser(opts.onNotify)
    const runtimeDir =
      process.env.XDG_RUNTIME_DIR || (typeof process.getuid === 'function' ? `/run/user/${process.getuid()}` : '')
    const dbusAddr =
      process.env.DBUS_SESSION_BUS_ADDRESS ||
      (runtimeDir && existsSync(join(runtimeDir, 'bus')) ? `unix:path=${join(runtimeDir, 'bus')}` : '')
    const env = {
      ...process.env,
      ...(dbusAddr ? { DBUS_SESSION_BUS_ADDRESS: dbusAddr } : {})
    }
    try {
      const child = spawn(
        'dbus-monitor',
        ['--session', "type='method_call',interface='org.freedesktop.Notifications'"],
        { stdio: ['ignore', 'pipe', 'ignore'], env }
      )
      proc = child
      active = true
      child.stdout?.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8')
        const lastNl = buffer.lastIndexOf('\n')
        if (lastNl >= 0) {
          parser.feed(buffer.slice(0, lastNl + 1))
          buffer = buffer.slice(lastNl + 1)
        }
      })
      child.on('exit', () => {
        parser.end()
        if (proc === child) {
          proc = null
          active = false
        }
      })
      child.on('error', (err) => {
        opts.log?.('dbus-monitor unavailable:', err.message)
        if (proc === child) {
          proc = null
          active = false
        }
      })
    } catch (err) {
      opts.log?.('failed to start dbus-monitor:', err)
      proc = null
      active = false
    }
  }

  function stop(): void {
    if (!proc) return
    const child = proc
    proc = null
    active = false
    buffer = ''
    try {
      child.kill()
    } catch {
      // already gone
    }
  }

  return {
    start,
    stop,
    isActive: () => active
  }
}
