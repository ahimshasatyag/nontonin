export const BOOKMARK_STORAGE_PREFIX = 'nontonin:bookmarks:v2'
export const BOOKMARK_UPDATED_EVENT = 'nontonin:reminders-updated'

export function getBookmarkStorageKey(userId?: string | null): string | null {
  const normalized = userId?.trim()
  if (!normalized) return null
  return `${BOOKMARK_STORAGE_PREFIX}:user:${normalized}`
}

export function readBookmarkedIds(userId?: string | null): number[] {
  if (typeof window === 'undefined') return []
  const key = getBookmarkStorageKey(userId)
  if (!key) return []
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is number => typeof item === 'number')
  } catch {
    return []
  }
}

export function writeBookmarkedIds(
  ids: number[],
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return
  const key = getBookmarkStorageKey(userId)
  if (!key) return
  try {
    window.localStorage.setItem(key, JSON.stringify(ids))
    window.dispatchEvent(new Event(BOOKMARK_UPDATED_EVENT))
  } catch {
    // Ignore storage quota errors
  }
}
