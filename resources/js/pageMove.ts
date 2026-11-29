// Returns a new page order with the page at `from` moved to `to`, or null when the move is invalid.
export function movePageOrder<T>(pages: T[], from: number, to: number): T[] | null {
  if (from < 0 || from >= pages.length || to < 0 || to >= pages.length || from === to) return null
  const next = pages.slice()
  const [page] = next.splice(from, 1)
  next.splice(to, 0, page)
  return next
}
