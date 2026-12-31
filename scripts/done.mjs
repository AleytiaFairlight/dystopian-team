const GOODBYE_MS = 10 * 60_000

export const doneAt = ({ handoverAt, lastPostAt, isOnline }) => {
  if (!handoverAt || isOnline) return null
  const isBackSince = Date.parse(lastPostAt ?? '') - Date.parse(handoverAt) > GOODBYE_MS
  return isBackSince ? null : handoverAt
}
