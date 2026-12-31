import {
  CALL_PROVIDERS,
  DEFAULT_VIDEO_CALLING_SETTINGS,
  PROVIDER_META,
  type CallMode,
  type CallProvider,
  type IncomingCallDto,
  type VideoCallingSettings
} from './types'

export function isCallProvider(value: unknown): value is CallProvider {
  return value === 'facetime' || value === 'meet' || value === 'messenger'
}

export function providerSupportsAudio(provider: CallProvider): boolean {
  return PROVIDER_META[provider].supportsAudio
}

export function normalizeSettings(raw: unknown): VideoCallingSettings {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const enabledRaw =
    src.enabledServices && typeof src.enabledServices === 'object' && !Array.isArray(src.enabledServices)
      ? (src.enabledServices as Record<string, unknown>)
      : {}
  return {
    incomingCallsEnabled:
      typeof src.incomingCallsEnabled === 'boolean'
        ? src.incomingCallsEnabled
        : DEFAULT_VIDEO_CALLING_SETTINGS.incomingCallsEnabled,
    enabledServices: {
      facetime: typeof enabledRaw.facetime === 'boolean' ? enabledRaw.facetime : true,
      meet: typeof enabledRaw.meet === 'boolean' ? enabledRaw.meet : true,
      messenger: typeof enabledRaw.messenger === 'boolean' ? enabledRaw.messenger : true
    }
  }
}

export interface LaunchTarget {
  kind: 'openbubbles' | 'pwa'
  provider: CallProvider
  url?: string
  mode: CallMode
}

export function buildLaunchTarget(provider: CallProvider, mode: CallMode = 'video'): LaunchTarget {
  if (provider === 'facetime') {
    return { kind: 'openbubbles', provider, mode }
  }
  if (provider === 'meet') {
    return { kind: 'pwa', provider, url: 'https://meet.google.com/calling', mode: 'video' }
  }
  return { kind: 'pwa', provider, url: 'https://www.messenger.com/', mode }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function textOnColor(hex: string): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return '#FFFFFF'
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return lum > 0.62 ? '#231F1A' : '#FFFFFF'
}

export interface DesktopNotificationEvent {
  appName: string
  summary: string
  body: string
}

const CALL_KEYWORDS_RE =
  /\b(incoming\s+(video\s+|audio\s+|facetime\s+)?call|is\s+calling|calling\s+you|video\s+call|audio\s+call|facetime\s+(video|audio)|ringing)\b/i

function extractCallerName(summary: string, body: string): string {
  const cleanSummary = summary.trim()
  const cleanBody = body.trim()
  const fromSummary = cleanSummary
    .replace(/\s+is\s+calling.*$/i, '')
    .replace(/^incoming\s+(video\s+|audio\s+|facetime\s+)?call\s*(from\s+)?/i, '')
    .trim()
  if (fromSummary && !/^google meet$|^messenger$|^facebook messenger$|^facetime$|^openbubbles$/i.test(fromSummary)) {
    return fromSummary.slice(0, 80)
  }
  const fromBody = cleanBody
    .replace(/\s+is\s+calling.*$/i, '')
    .replace(/^incoming\s+(video\s+|audio\s+|facetime\s+)?call\s*(from\s+)?/i, '')
    .trim()
  return (fromBody || cleanSummary || 'Incoming call').slice(0, 80)
}

/**
 * Inspects a Linux desktop notification and returns an IncomingCallDto only
 * when it represents an incoming call from an enabled calling provider.
 */
export function parseIncomingNotification(
  notif: DesktopNotificationEvent,
  enabledServices: Record<CallProvider, boolean>,
  nowIso: string = new Date().toISOString()
): IncomingCallDto | null {
  const appLow = notif.appName.toLowerCase()
  const sumLow = notif.summary.toLowerCase()
  const bodyLow = notif.body.toLowerCase()
  const combined = `${notif.summary} ${notif.body}`.trim()

  let provider: CallProvider | null = null
  const isWebApp =
    appLow.includes('chromium') ||
    appLow.includes('chrome') ||
    appLow.includes('openskylight') ||
    appLow.includes('electron')

  if (appLow.includes('openbubbles') || appLow.includes('bluebubbles') || sumLow.includes('facetime')) {
    provider = 'facetime'
  } else if (
    (isWebApp || appLow.includes('meet')) &&
    (sumLow.includes('meet') || bodyLow.includes('meet.google.com') || bodyLow.includes('google meet'))
  ) {
    provider = 'meet'
  } else if (
    (isWebApp || appLow.includes('messenger')) &&
    (sumLow.includes('messenger') || bodyLow.includes('messenger.com') || appLow.includes('messenger'))
  ) {
    provider = 'messenger'
  }

  if (!provider || !enabledServices[provider]) return null
  if (!CALL_KEYWORDS_RE.test(combined)) return null

  const callerName = extractCallerName(notif.summary, notif.body)

  return {
    id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    provider,
    callerName,
    contactColor: PROVIDER_META[provider].color,
    photoDataUrl: null,
    receivedAt: nowIso
  }
}

export function listEnabledProviders(enabledServices: Record<CallProvider, boolean>): CallProvider[] {
  return CALL_PROVIDERS.filter((p) => enabledServices[p])
}
