// The waiting merge requests this browser has told its user about, by their address on the git host.
// Kept in the browser, so a notice comes once and not again after a reload.

const KEY = 'acex-merge-requests-seen'

export function readSeen() {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(stored) ? stored : [])
  } catch {
    return new Set()
  }
}

function writeSeen(seen) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...seen]))
  } catch {
    // Storage is off (a private window): a notice can then come again after a reload.
  }
}

/** Remember these as seen, for example one this browser sent itself. */
export function markSeen(urls) {
  const seen = readSeen()
  urls.forEach(url => seen.add(url))
  writeSeen(seen)
}

/**
 * The merge requests in `listed` that this browser has not seen, which are then remembered as seen.
 * Those that no longer wait are forgotten, but only when every repository was listed in full: one that
 * is missing because its git host did not answer has not been merged.
 */
export function takeUnseen(listed) {
  const seen = readSeen()
  const waiting = new Set(listed.items.map(item => item.url))
  const unseen = listed.items.filter(item => !seen.has(item.url))
  const complete = listed.errors.length === 0 && !listed.truncated
  const kept = new Set([...seen].filter(url => !complete || waiting.has(url)))
  unseen.forEach(item => kept.add(item.url))
  if (unseen.length > 0 || kept.size !== seen.size) writeSeen(kept)
  return unseen
}
