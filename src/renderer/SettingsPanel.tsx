import {
  DEFAULT_VIDEO_CALLING_SETTINGS,
  PROVIDER_META,
  type CallProvider,
  type VideoCallingSettings,
  type VideoCallingStatusDto
} from '../shared/types'
import { ProviderGlyph } from './components'
import { EXT_ID, getSdk } from './sdk'

export function SettingsPanel() {
  const sdk = getSdk()
  const { data: status } = sdk.useExtensionQuery<VideoCallingStatusDto>(EXT_ID, 'services:getStatus', undefined, {
    staleTime: 5_000,
    refetchInterval: 10_000
  })
  const updateSettings = sdk.useExtensionMutation<Partial<VideoCallingSettings>>(EXT_ID, 'settings:update')
  const openSetup = sdk.useExtensionMutation<{ provider: CallProvider }>(EXT_ID, 'services:openSetup', {
    invalidate: false
  })

  const enabledServices = status?.enabledServices ?? DEFAULT_VIDEO_CALLING_SETTINGS.enabledServices
  const incomingEnabled = status?.incomingCallsEnabled ?? DEFAULT_VIDEO_CALLING_SETTINGS.incomingCallsEnabled

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold text-ink">Incoming call popups</p>
          <p className="text-sm font-semibold text-ink-soft">
            {incomingEnabled
              ? status?.dbusListenerActive
                ? 'Listening for incoming calls (wakes screensaver, quiet during sleep).'
                : 'Enabled · desktop notification monitor inactive on this platform.'
              : 'Incoming call overlay is paused.'}
          </p>
        </div>
        <sdk.ui.Toggle
          checked={incomingEnabled}
          onChange={(checked) => updateSettings.mutate({ incomingCallsEnabled: checked })}
          label="Incoming call popups"
        />
      </div>

      <div className="flex items-center gap-2 text-xs font-extrabold text-ink-soft">
        <span
          className={`rounded-full px-2.5 py-1 ${status?.cameraAvailable ? 'vc-badge-ready' : 'vc-badge-warn'}`}
        >
          {status?.cameraAvailable ? 'Webcam detected' : 'Webcam unavailable'}
        </span>
        <span
          className={`rounded-full px-2.5 py-1 ${status?.dbusListenerActive ? 'vc-badge-ready' : 'vc-badge-muted'}`}
        >
          {status?.dbusListenerActive ? 'D-Bus monitor active' : 'D-Bus monitor off'}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {(status?.services ?? []).map((svc) => {
          const enabled = enabledServices[svc.provider]
          const badgeClass = svc.running
            ? 'vc-badge-ready'
            : svc.installed && svc.configured
              ? 'vc-badge-warn'
              : 'vc-badge-muted'

          return (
            <div key={svc.provider} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: PROVIDER_META[svc.provider].color }}
                  >
                    <ProviderGlyph provider={svc.provider} size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-ink">{svc.label}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${badgeClass}`}>
                        {svc.detail}
                      </span>
                    </div>
                  </div>
                </div>
                <sdk.ui.Toggle
                  checked={enabled}
                  onChange={(checked) =>
                    updateSettings.mutate({ enabledServices: { ...enabledServices, [svc.provider]: checked } })
                  }
                  label={`Enable ${svc.label}`}
                />
              </div>

              {enabled && (
                <div className="flex justify-end border-t border-line/50 pt-2">
                  <button
                    type="button"
                    onClick={() => openSetup.mutate({ provider: svc.provider })}
                    className="pressable rounded-full border border-line bg-paper px-4 py-1.5 text-xs font-extrabold text-ink"
                  >
                    {svc.provider === 'facetime' ? 'Sign in / Open setup' : 'Sign in / Open app'}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
