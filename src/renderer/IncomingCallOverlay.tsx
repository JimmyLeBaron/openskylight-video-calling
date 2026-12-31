import { PROVIDER_META, type IncomingCallDto } from '../shared/types'
import { ContactAvatar, PhoneIcon, VideoCameraIcon } from './components'
import { EXT_ID, getSdk } from './sdk'

export function IncomingCallOverlay() {
  const sdk = getSdk()
  const { data: incoming } = sdk.useExtensionQuery<IncomingCallDto | null>(
    EXT_ID,
    'incoming:getActive',
    undefined,
    { staleTime: 0, refetchInterval: 2_000 }
  )
  const answer = sdk.useExtensionMutation<undefined>(EXT_ID, 'incoming:answer')
  const dismiss = sdk.useExtensionMutation<undefined>(EXT_ID, 'incoming:dismiss')

  if (!incoming) return null

  const meta = PROVIDER_META[incoming.provider]

  return (
    <div
      className="vc-overlay-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-label={`Incoming call from ${incoming.callerName}`}
    >
      <div className="vc-modal-card flex flex-col items-center text-center" style={{ maxWidth: '32rem' }}>
        <p className="text-xs font-extrabold tracking-widest text-ink-faint uppercase">
          Incoming {meta.shortLabel} call
        </p>

        <div
          className="relative flex items-center justify-center"
          style={{ marginTop: '2.25rem', marginBottom: '0.5rem', width: '9rem', height: '9rem' }}
        >
          <span
            className="vc-pulse-ring absolute rounded-full"
            style={{
              width: '7.5rem',
              height: '7.5rem',
              backgroundColor: meta.color
            }}
          />
          <ContactAvatar
            name={incoming.callerName}
            color={incoming.contactColor ?? meta.color}
            photoDataUrl={incoming.photoDataUrl}
            badgeProvider={incoming.provider}
            size="xl"
          />
        </div>

        <h2 className="mt-4 font-display text-4xl font-semibold text-ink">{incoming.callerName}</h2>
        <p className="mt-1 text-base font-bold text-ink-soft">{meta.label}</p>

        <div className="mt-8 grid w-full grid-cols-2 gap-4">
          <button
            type="button"
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate(undefined)}
            className="pressable vc-btn-decline flex vc-min-h-16 items-center justify-center gap-2 rounded-2xl px-6 text-xl font-extrabold shadow-card"
          >
            <sdk.icons.XIcon size={24} />
            Dismiss
          </button>
          <button
            type="button"
            disabled={answer.isPending}
            onClick={() => answer.mutate(undefined)}
            className="pressable vc-btn-answer flex vc-min-h-16 items-center justify-center gap-2 rounded-2xl px-6 text-xl font-extrabold shadow-card"
          >
            {incoming.provider === 'facetime' ? <PhoneIcon size={22} /> : <VideoCameraIcon size={22} />}
            Answer
          </button>
        </div>
      </div>
    </div>
  )
}
