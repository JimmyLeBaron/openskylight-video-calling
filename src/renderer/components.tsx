import { getInitials, textOnColor } from '../shared/calling'
import { PROVIDER_META, type CallProvider } from '../shared/types'

export function VideoCameraIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="14" height="12" rx="3" />
      <path d="M16 10l6-3v10l-6-3v-4z" />
    </svg>
  )
}

export function PhoneIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

export function MessageCircleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.03 2 11c0 2.82 1.47 5.34 3.77 6.98V22l3.87-2.12c.76.21 1.56.32 2.36.32 5.52 0 10-4.03 10-9s-4.48-9-10-9zm1 12.1-2.55-2.72-4.98 2.72 5.47-5.8 2.61 2.72 4.92-2.72-5.47 5.8z" />
    </svg>
  )
}

export function ProviderGlyph({ provider, size = 14 }: { provider: CallProvider; size?: number }) {
  if (provider === 'facetime') return <VideoCameraIcon size={size} />
  if (provider === 'meet') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="6" width="12" height="12" rx="2.5" />
        <path d="M15 10l6-3.5v11L15 14v-4z" />
      </svg>
    )
  }
  return <MessageCircleIcon size={size} />
}

export function ServiceBadge({ provider, size = 'md' }: { provider: CallProvider; size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'lg' ? 'vc-h-7 vc-w-7' : size === 'sm' ? 'vc-h-5 vc-w-5' : 'vc-h-6 vc-w-6'
  const iconSize = size === 'lg' ? 15 : size === 'sm' ? 11 : 13
  return (
    <span
      title={PROVIDER_META[provider].shortLabel}
      className={`inline-flex items-center justify-center rounded-full text-white ring-2 ring-card vc-shadow-sm ${dim}`}
      style={{ backgroundColor: PROVIDER_META[provider].color }}
    >
      <ProviderGlyph provider={provider} size={iconSize} />
    </span>
  )
}

export function ContactAvatar({
  name,
  color,
  photoDataUrl,
  badgeProvider,
  size = 'md'
}: {
  name: string
  color: string
  photoDataUrl: string | null
  badgeProvider?: CallProvider | null
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const box =
    size === 'xl'
      ? 'vc-h-28 vc-w-28 text-4xl'
      : size === 'lg'
        ? 'vc-h-24 vc-w-24 text-3xl'
        : size === 'sm'
          ? 'vc-h-14 vc-w-14 text-lg'
          : 'vc-h-20 vc-w-20 text-2xl'
  const badgeSize = size === 'xl' || size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'md'

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`flex items-center justify-center overflow-hidden rounded-full font-extrabold shadow-card ring-2 ring-line ${box}`}
        style={{ backgroundColor: color, color: textOnColor(color) }}
      >
        {photoDataUrl ? (
          <img src={photoDataUrl} alt={name} className="h-full w-full vc-object-cover" />
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </div>
      {badgeProvider && (
        <span className="absolute right-0 bottom-0">
          <ServiceBadge provider={badgeProvider} size={badgeSize} />
        </span>
      )}
    </div>
  )
}
