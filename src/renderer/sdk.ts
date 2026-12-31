export const EXT_ID = 'video-calling'

export interface OslSdk {
  React: typeof import('react')
  jsxRuntime: unknown
  invoke: <T = unknown>(extensionId: string, method: string, payload?: unknown) => Promise<T>
  useExtensionQuery: <T = unknown>(
    extensionId: string,
    method: string,
    payload?: unknown,
    opts?: { staleTime?: number; refetchInterval?: number | false; enabled?: boolean }
  ) => { data: T | undefined; isPending: boolean; error: Error | null; refetch: () => Promise<unknown> }
  useExtensionMutation: <TInput = unknown, TOutput = unknown>(
    extensionId: string,
    method: string,
    opts?: { invalidate?: boolean; onSuccess?: (data: TOutput) => void }
  ) => { mutate: (input: TInput, opts?: { onSuccess?: (data: TOutput) => void }) => void; isPending: boolean }
  useInvalidateExtension: (extensionId: string) => () => void
  useAuthStatus: () => { data?: { pinSet: boolean; unlocked: boolean } }
  verifyPin: (pin: string) => Promise<{ valid: boolean }>
  pushToast: (msg: string) => void
  navigate: (view: string) => void
  register: (
    extensionId: string,
    def: {
      tiles?: Record<string, unknown>
      pages?: Record<string, unknown>
      settings?: unknown
      overlay?: unknown
    }
  ) => void
  ui: {
    TileTitle: import('react').ComponentType<{ children: import('react').ReactNode }>
    Placeholder: import('react').ComponentType<{ children: import('react').ReactNode }>
    BigButton: import('react').ComponentType<{
      variant?: 'primary' | 'ghost' | 'danger'
      disabled?: boolean
      onClick?: () => void
      children: import('react').ReactNode
    }>
    FieldLabel: import('react').ComponentType<{ children: import('react').ReactNode }>
    Toggle: import('react').ComponentType<{ checked: boolean; onChange: (checked: boolean) => void; label?: string }>
    Dialog: import('react').ComponentType<{
      open: boolean
      onClose: () => void
      title: string
      children: import('react').ReactNode
    }>
    OskInput: import('react').ComponentType<{
      value: string
      onChange: (value: string) => void
      placeholder?: string
      autoFocus?: boolean
    }>
    PinDialog: import('react').ComponentType<{
      open: boolean
      title: string
      error?: string | null
      onClose: () => void
      onSubmit: (pin: string) => void
    }>
  }
  icons: {
    PlusIcon: import('react').ComponentType<{ size?: number }>
    PencilIcon: import('react').ComponentType<{ size?: number }>
    TrashIcon: import('react').ComponentType<{ size?: number }>
    XIcon: import('react').ComponentType<{ size?: number }>
    LockIcon: import('react').ComponentType<{ size?: number }>
  }
}

export function getSdk(): OslSdk {
  const sdk = (window as unknown as { __OSL_SDK__?: OslSdk }).__OSL_SDK__
  if (!sdk) throw new Error('OpenSkyLight renderer SDK not available')
  return sdk
}
