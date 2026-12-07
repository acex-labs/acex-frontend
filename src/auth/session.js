// The id of this browser tab's session. It is random and made once for each tab: a reload keeps it, a new tab has
// another. It goes with the calls to ACEX so that the audit log and a bug report can tell what the tab did.
export const SESSION_HEADER = 'X-ACEX-Session'

const KEY = 'acex-session'
let _id = null

function make() {
  // randomUUID is only there on https and localhost; getRandomValues is there on every page.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return 'web-' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

export function sessionId() {
  if (_id) return _id
  try {
    _id = sessionStorage.getItem(KEY)
    if (!_id) {
      _id = make()
      sessionStorage.setItem(KEY, _id)
    }
  } catch {
    // Storage is off (some private modes): the tab keeps its id for as long as the page lives.
    _id = _id || make()
  }
  return _id
}
