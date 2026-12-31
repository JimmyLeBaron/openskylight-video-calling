import { listEnabledProviders } from '../shared/calling'
import {
  DEFAULT_VIDEO_CALLING_SETTINGS,
  PROVIDER_META,
  type CallProvider,
  type VideoCallingStatusDto
} from '../shared/types'
import { ProviderGlyph } from './components'
import { EXT_ID, getSdk } from './sdk'

export function CallsView() {
  const sdk = getSdk()
  const { data: status } = sdk.useExtensionQuery<VideoCallingStatusDto>(EXT_ID, 'services:getStatus', undefined, {
    staleTime: 10_000,
    refetchInterval: 15_000
  })
  const openApp = sdk.useExtensionMutation<{ provider: CallProvider }>(EXT_ID, 'call:openApp', { invalidate: false })

  const enabledServices = status?.enabledServices ?? DEFAULT_VIDEO_CALLING_SETTINGS.enabledServices
  const enabledProviders = listEnabledProviders(enabledServices)

  return (
    <div className="flex h-full min-h-0 flex-col gap-6 p-6 vc-overflow-y-auto">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Calls</h1>
        <p className="mt-1 text-sm font-semibold text-ink-soft">
          Choose a calling app to open on the display.
        </p>
      </div>

      {enabledProviders.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl border border-line vc-surface-soft p-10 text-center">
          <p className="font-display text-2xl font-semibold text-ink">No calling services enabled</p>
          <p className="max-w-md text-sm font-semibold text-ink-soft">
            Turn on FaceTime, Google Meet, or Facebook Messenger in Settings → Extensions → Video Calling.
          </p>
        </div>
      ) : (
        <div className="vc-launcher-grid">
          {enabledProviders.map((provider) => {
            const meta = PROVIDER_META[provider]
            const svc = status?.services.find((s) => s.provider === provider)
            const badgeClass = svc?.running
              ? 'vc-badge-ready'
              : svc?.installed && svc?.configured
                ? 'vc-badge-warn'
                : 'vc-badge-muted'

            return (
              <button
                key={provider}
                type="button"
                disabled={openApp.isPending}
                onClick={() =>
                  openApp.mutate(
                    { provider },
                    { onSuccess: () => sdk.pushToast(`Opening ${meta.shortLabel}…`) }
                  )
                }
                className="pressable flex flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-card p-8 text-center shadow-card disabled:opacity-60"
              >
                <span
                  className="inline-flex vc-h-20 vc-w-20 items-center justify-center rounded-full text-white shadow-card"
                  style={{ backgroundColor: meta.color }}
                >
                  <ProviderGlyph provider={provider} size={36} />
                </span>
                <div className="flex flex-col items-center gap-1">
                  <span className="font-display text-2xl font-semibold text-ink">{meta.label}</span>
                  <span className="text-sm font-semibold text-ink-soft">{meta.subtitle}</span>
                </div>
                {svc && (
                  <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${badgeClass}`}>
                    {svc.detail}
                  </span>
                )}
                <span className="mt-1 inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-paper px-5 text-sm font-extrabold text-ink">
                  Open {meta.shortLabel}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
