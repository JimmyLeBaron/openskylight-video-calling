import { normalizeSettings, parseIncomingNotification } from './shared/calling'
import {
  PROVIDER_META,
  type CallProvider,
  type IncomingCallDto,
  type VideoCallingSettings,
  type VideoCallingStatusDto
} from './shared/types'
import {
  createNotificationMonitor,
  launchCallingService,
  launchServiceSetup,
  probeServiceReadiness
} from './main/runtime'

export interface ExtensionMainContext {
  id: string
  dataDir: string
  settings: {
    get<T = unknown>(key: string, fallback?: T): T | undefined
    set(key: string, value: unknown): void
    getAll(): Record<string, unknown>
  }
  ipc: {
    handle(
      method: string,
      handler: (payload: unknown, caller: 'kiosk' | 'companion') => Promise<unknown> | unknown,
      opts?: { companion?: boolean }
    ): void
  }
  kiosk: {
    isSleeping(): boolean
    wakeScreensaver(): void
  }
  auth: {
    pinSet(): boolean
    isUnlocked(): boolean
    assertUnlocked(): void
  }
  broadcast: () => void
  log: (...args: unknown[]) => void
}

const INCOMING_TTL_MS = 45_000

export function activate(ctx: ExtensionMainContext): () => void {
  let activeIncoming: IncomingCallDto | null = null
  let expireTimer: ReturnType<typeof setTimeout> | null = null

  function getSettings(): VideoCallingSettings {
    return normalizeSettings(ctx.settings.getAll())
  }

  function clearIncoming(): void {
    if (expireTimer) {
      clearTimeout(expireTimer)
      expireTimer = null
    }
    if (activeIncoming !== null) {
      activeIncoming = null
      ctx.broadcast()
    }
  }

  function presentIncoming(call: IncomingCallDto): void {
    if (ctx.kiosk.isSleeping()) return
    activeIncoming = call
    if (expireTimer) clearTimeout(expireTimer)
    expireTimer = setTimeout(() => {
      activeIncoming = null
      expireTimer = null
      ctx.broadcast()
    }, INCOMING_TTL_MS)
    ctx.kiosk.wakeScreensaver()
    ctx.broadcast()
  }

  const monitor = createNotificationMonitor({
    log: ctx.log,
    onNotify: (notif) => {
      const cfg = getSettings()
      if (!cfg.incomingCallsEnabled) return
      if (ctx.kiosk.isSleeping()) return
      const parsed = parseIncomingNotification(notif, cfg.enabledServices)
      if (!parsed) return
      presentIncoming(parsed)
    }
  })

  function syncMonitor(): void {
    const cfg = getSettings()
    if (cfg.incomingCallsEnabled) {
      monitor.start()
    } else {
      monitor.stop()
      clearIncoming()
    }
  }

  function assertCanEdit(caller: 'kiosk' | 'companion'): void {
    if (caller === 'kiosk') {
      ctx.auth.assertUnlocked()
    }
  }

  syncMonitor()

  ctx.ipc.handle('call:openApp', async (payload) => {
    const { provider } = (payload ?? {}) as { provider?: CallProvider }
    const cfg = getSettings()
    if (!provider || !PROVIDER_META[provider] || !cfg.enabledServices[provider]) {
      throw new Error('Calling service is disabled')
    }
    return launchCallingService(provider)
  })

  ctx.ipc.handle('incoming:getActive', () => activeIncoming)

  ctx.ipc.handle('incoming:answer', async () => {
    const current = activeIncoming
    clearIncoming()
    if (!current) return { ok: false }
    if (!current.simulated) {
      await launchCallingService(current.provider)
    }
    return { ok: true, provider: current.provider }
  })

  ctx.ipc.handle('incoming:dismiss', () => {
    clearIncoming()
    return { ok: true }
  })

  ctx.ipc.handle('incoming:simulate', (payload) => {
    const { provider, callerName } = (payload ?? {}) as { provider?: CallProvider; callerName?: string }
    const chosen: CallProvider = provider && PROVIDER_META[provider] ? provider : 'facetime'
    const name = callerName?.trim() || 'Grandma'
    presentIncoming({
      id: `sim-${Date.now()}`,
      provider: chosen,
      callerName: name,
      contactColor: PROVIDER_META[chosen].color,
      photoDataUrl: null,
      receivedAt: new Date().toISOString(),
      simulated: true
    })
    return activeIncoming
  })

  ctx.ipc.handle('settings:get', () => getSettings(), { companion: true })

  ctx.ipc.handle(
    'settings:update',
    (payload, caller) => {
      assertCanEdit(caller)
      const current = getSettings()
      const patch = (payload ?? {}) as Partial<VideoCallingSettings>
      const next: VideoCallingSettings = normalizeSettings({
        incomingCallsEnabled:
          typeof patch.incomingCallsEnabled === 'boolean'
            ? patch.incomingCallsEnabled
            : current.incomingCallsEnabled,
        enabledServices: {
          ...current.enabledServices,
          ...(patch.enabledServices && typeof patch.enabledServices === 'object' ? patch.enabledServices : {})
        }
      })
      ctx.settings.set('incomingCallsEnabled', next.incomingCallsEnabled)
      ctx.settings.set('enabledServices', next.enabledServices)
      syncMonitor()
      ctx.broadcast()
      return next
    },
    { companion: true }
  )

  ctx.ipc.handle(
    'services:getStatus',
    async (): Promise<VideoCallingStatusDto> => {
      const cfg = getSettings()
      const probe = await probeServiceReadiness()
      return {
        cameraAvailable: probe.cameraAvailable,
        dbusListenerActive: monitor.isActive(),
        incomingCallsEnabled: cfg.incomingCallsEnabled,
        enabledServices: cfg.enabledServices,
        services: probe.services
      }
    },
    { companion: true }
  )

  ctx.ipc.handle('services:openSetup', async (payload) => {
    const { provider } = (payload ?? {}) as { provider?: CallProvider }
    if (!provider || !PROVIDER_META[provider]) throw new Error('Unknown calling service')
    return launchServiceSetup(provider)
  })

  return () => {
    monitor.stop()
    if (expireTimer) clearTimeout(expireTimer)
  }
}
