import { API_URL } from '../config.js'

// The click trail: what a person did in this tab, so that a problem they report can be followed step by step. ACEX
// says whether it is wanted (ACEX_AUDIT_CLICKS). What someone types is never part of it.
const TRAIL_URL = `${API_URL}/api/v1/audit/trail`
const SEND_EVERY_MS = 5000
const BATCH = 50
const KEEP = 200
const CLICKABLE = 'button, a[href], summary, input[type="button"], input[type="submit"], [role="button"], ' +
  '[role="menuitem"], [role="tab"], [role="switch"]'
const NOT_TYPED = ['button', 'submit', 'reset', 'checkbox', 'radio', 'hidden', 'file', 'image']

export async function trailWanted() {
  try {
    const res = await fetch(TRAIL_URL)
    return res.ok && (await res.json()).enabled === true
  } catch {
    return false
  }
}

const oneLine = text => String(text ?? '').replace(/\s+/g, ' ').trim()

// A label can show what is in a field of the page, which is what someone typed, so that is taken out of it.
function clean(text) {
  let out = oneLine(text)
  for (const field of document.querySelectorAll('input, textarea, [contenteditable="true"]')) {
    if (NOT_TYPED.includes(field.type)) continue
    const typed = oneLine(field.value ?? field.textContent)
    if (typed.length >= 3) out = out.replace(new RegExp(typed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '…')
  }
  return out.replace(/[^\s<>()]+@[^\s<>()]+\.[^\s<>()]+/g, '[email]').slice(0, 120)
}

// `data-trail` names an element whose own text must not be sent, such as the menu that shows who is logged in.
function labelOf(element) {
  const named = element.dataset.trail || element.getAttribute('aria-label') || element.getAttribute('title')
  const label = clean(named || (element.tagName === 'INPUT' ? element.value : element.textContent))
  if (label) return label
  const icon = element.querySelector('svg')?.getAttribute('class')?.match(/\blucide-([a-z0-9-]+)/)?.[1]
  return icon ? `icon ${icon}` : null
}

// An error message can quote what it was given, so quoted parts are taken out.
function errorText(error) {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? 'error')
  return clean(text.replace(/(["'`]).*?\1/g, '…'))
}

export function startTrail() {
  let waiting = []

  const send = () => {
    if (!waiting.length) return
    const now = Date.now()
    const events = waiting.splice(0, BATCH).map(({ at, ...event }) => ({ ...event, age_ms: Math.min(now - at, 3_600_000) }))
    // A batch that does not get through is dropped: the trail must never get in the way of the page.
    fetch(TRAIL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events }),
      keepalive: true,
    }).catch(() => {})
  }

  const add = (kind, label = null) => {
    waiting.push({ kind, path: window.location.pathname.slice(0, 500), label, at: Date.now() })
    waiting = waiting.slice(-KEEP)
    if (waiting.length >= BATCH) send()
  }

  // Whatever goes wrong in here stays in here.
  const safely = fn => event => {
    try {
      fn(event)
    } catch {
      // Nothing: a step is lost, the page goes on.
    }
  }

  const clicked = event => {
    const element = event.target.closest?.(CLICKABLE)
    if (element && !element.closest('[contenteditable="true"]')) add('click', labelOf(element))
  }
  // A mouse or a finger is noted as it goes down: a dropdown opens right then, and no click reaches it. A keyboard has
  // no such moment, only a click without a count.
  const onPointerDown = safely(event => {
    if (event.button === 0) clicked(event)
  })
  const onKeyboardClick = safely(event => {
    if (event.detail === 0) clicked(event)
  })
  const onError = safely(event => add('error', errorText(event.error ?? event.message)))
  const onRejection = safely(event => add('error', errorText(event.reason)))
  const onHidden = safely(() => {
    if (document.visibilityState === 'hidden') send()
  })

  // On the way down, before the page acts on the click and changes what is on screen.
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('click', onKeyboardClick, true)
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  document.addEventListener('visibilitychange', onHidden)
  const timer = setInterval(safely(send), SEND_EVERY_MS)

  return {
    page: safely(() => add('page')),
    stop() {
      clearInterval(timer)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('click', onKeyboardClick, true)
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
      document.removeEventListener('visibilitychange', onHidden)
    },
  }
}
