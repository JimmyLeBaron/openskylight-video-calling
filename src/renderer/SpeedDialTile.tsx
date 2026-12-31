import { listEnabledProviders } from '../shared/calling'
import {
  DEFAULT_VIDEO_CALLING_SETTINGS,
  PROVIDER_META,
  type CallProvider,
  type VideoCallingSettings
} from '../shared/types'
import { ProviderGlyph } from './components'
import { EXT_ID, getSdk } from './sdk'

export function SpeedDialTile() {
  const sdk = getSdk()
  const { data: settings = DEFAULT_VIDEO_CALLING_SETTINGS } = sdk.useExtensionQuery<VideoCallingSettings>(
    EXT_ID,
    'settings:get',
    undefined,
    { staleTime: 30_000 }
  )
  const openApp = sdk.useExtensionMutation<{ provider: CallProvider }>(EXT_ID, 'call:openApp', { invalidate: false })

  const enabledProviders = listEnabledProviders(settings.enabledServices)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <span className="text-xs font-extrabold tracking-wide text-ink-faint uppercase">Video Calling</span>
        <button
          type="button"
          onClick={() => sdk.navigate(`ext:${EXT_ID}:calls`)}
          className="pressable rounded-full px-2.5 py-1 text-xs font-extrabold text-ember-deep hover:bg-ember/10"
        >
          All →
        </button>
      </div>

      {enabledProviders.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm font-bold text-ink-soft">No services enabled</p>
          <button
            type="button"
            onClick={() => sdk.navigate(`ext:${EXT_ID}:calls`)}
            className="pressable rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-extrabold text-ink"
          >
            Open Calls
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-wrap items-center justify-center gap-2.5 vc-overflow-y-auto">
          {enabledProviders.map((provider) => {
            const meta = PROVIDER_META[provider]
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
                className="pressable flex min-w-20 flex-1 flex-col items-center gap-1.5 rounded-2xl border border-line bg-paper px-3 py-3 text-center hover:bg-paper-deep/50 disabled:opacity-60"
              >
                <span
                  className="inline-flex vc-h-14 vc-w-14 items-center justify-center rounded-full text-white vc-shadow-sm"
                  style={{ backgroundColor: meta.color }}
                >
                  <ProviderGlyph provider={provider} size={24} />
                </span>
                <span className="w-full truncate text-sm font-extrabold text-ink">{meta.shortLabel}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
