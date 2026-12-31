export const EXT_ID = 'video-calling'

export interface OslCompanionSdk {
  React: typeof import('react')
  jsxRuntime: unknown
  invoke: <T = unknown>(extensionId: string, method: string, payload?: unknown) => Promise<T>
  useExtensionQuery: <T = unknown>(
    extensionId: string,
    method: string,
    payload?: unknown,
    opts?: { staleTime?: number; enabled?: boolean }
  ) => { data: T | undefined; isPending: boolean; error: Error | null; refetch: () => Promise<unknown> }
  useExtensionMutation: <TInput = unknown, TOutput = unknown>(
    extensionId: string,
    method: string,
    opts?: { invalidate?: boolean; onSuccess?: (data: TOutput) => void }
  ) => {
    mutate: (input: TInput, opts?: { onSuccess?: (data: TOutput) => void }) => void
    mutateAsync: (input: TInput) => Promise<TOutput>
    isPending: boolean
  }
  useInvalidateExtension: (extensionId: string) => () => void
  register: (
    extensionId: string,
    def: { pages?: Record<string, unknown> }
  ) => void
}

export function getCompanionSdk(): OslCompanionSdk {
  const sdk = (window as unknown as { __OSL_COMPANION_SDK__?: OslCompanionSdk }).__OSL_COMPANION_SDK__
  if (!sdk) throw new Error('OpenSkyLight companion SDK not available')
  return sdk
}
