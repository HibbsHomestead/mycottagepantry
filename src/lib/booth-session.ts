import { withWorkspaceIdentity } from './identity-session'

const saves = new Set<() => Promise<boolean>>()

export const hasPendingBoothSave = () => !!saves.size
export const flushBoothSaves = async () =>
  (await Promise.all([...saves].map((save) => save()))).every(Boolean)
export function trackBoothSave(save: () => Promise<boolean>) {
  saves.add(save)
  return () => {
    saves.delete(save)
  }
}

export async function boothRequest<Result>(
  scope: string,
  id?: string,
  body?: object,
): Promise<Result> {
  const headers = {
    'X-Workspace-Editor-Scope': scope,
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  }
  const response = await withWorkspaceIdentity(() =>
    fetch(
      `/api/workspace?boothLayouts=1${id ? `&plan=${encodeURIComponent(id)}` : ''}`,
      {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      },
    ),
  )
  const result = await response.json()
  if (!response.ok)
    throw new Error(result.error || 'The floor plan request did not complete.')
  return result
}
