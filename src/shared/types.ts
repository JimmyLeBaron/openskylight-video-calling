export type CallProvider = 'facetime' | 'meet' | 'messenger'
export type CallMode = 'video' | 'audio'

export interface VideoCallingSettings {
  incomingCallsEnabled: boolean
  enabledServices: Record<CallProvider, boolean>
}

export interface IncomingCallDto {
  id: string
  provider: CallProvider
  callerName: string
  contactColor: string | null
  photoDataUrl: string | null
  receivedAt: string
  simulated?: boolean
}

export interface ServiceReadinessDto {
  provider: CallProvider
  label: string
  installed: boolean
  configured: boolean
  running: boolean
  detail: string
}

export interface VideoCallingStatusDto {
  cameraAvailable: boolean
  dbusListenerActive: boolean
  incomingCallsEnabled: boolean
  enabledServices: Record<CallProvider, boolean>
  services: ServiceReadinessDto[]
}

export const CALL_PROVIDERS: readonly CallProvider[] = ['facetime', 'meet', 'messenger']

export const PROVIDER_META: Record<
  CallProvider,
  { label: string; shortLabel: string; subtitle: string; color: string; supportsAudio: boolean }
> = {
  facetime: {
    label: 'FaceTime',
    shortLabel: 'FaceTime',
    subtitle: 'OpenBubbles app',
    color: '#22C55E',
    supportsAudio: true
  },
  meet: {
    label: 'Google Meet',
    shortLabel: 'Meet',
    subtitle: 'Google Meet web app',
    color: '#0EA5E9',
    supportsAudio: false
  },
  messenger: {
    label: 'Facebook Messenger',
    shortLabel: 'Messenger',
    subtitle: 'Messenger web app',
    color: '#8B5CF6',
    supportsAudio: true
  }
}

export const DEFAULT_VIDEO_CALLING_SETTINGS: VideoCallingSettings = {
  incomingCallsEnabled: true,
  enabledServices: {
    facetime: true,
    meet: true,
    messenger: true
  }
}
