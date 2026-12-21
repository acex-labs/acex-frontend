// Times as the person wants them: in the time zone they chose under Profile › Preferences, else the browser's. Every
// moment the frontend shows goes through here, written the same way everywhere: 2026-12-21 14:05:09.

const KEY = 'acex-time-zone'
const LOCALE = 'sv-SE'
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i

// The browser's own zone, what is used until another is chosen.
export const BROWSER_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone

function stored() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

let chosen = stored()

// The zone chosen, or null for the browser's.
export const timeZonePreference = () => chosen

export function setTimeZonePreference(zone) {
  chosen = zone || null
  try {
    if (chosen) localStorage.setItem(KEY, chosen)
    else localStorage.removeItem(KEY)
  } catch {
    // Not kept beyond this page, as in a private window.
  }
}

// The zone times are shown in.
export const timeZone = () => chosen ?? BROWSER_ZONE

// Every zone the browser knows.
export const timeZones = () => Intl.supportedValuesOf?.('timeZone') ?? ['UTC']

// A moment from the backend, which sends UTC without saying so; a Date or epoch milliseconds as they are.
export function parseTime(value) {
  if (value instanceof Date) return value
  if (typeof value === 'number') return new Date(value)
  return new Date(HAS_ZONE.test(value) ? value : `${value}Z`)
}

// "2026-12-21 14:05:09", or without the seconds.
export function formatDateTime(value, { seconds = true } = {}) {
  if (value == null || value === '') return '—'
  return parseTime(value).toLocaleString(LOCALE, {
    timeZone: timeZone(),
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', ...(seconds && { second: '2-digit' }),
  })
}

// "2026-12-21". A day the backend sends as a day (2026-12-21) has no zone and is shown as it is.
export function formatDate(value) {
  if (value == null || value === '') return '—'
  if (typeof value === 'string' && value.length === 10) return value
  return parseTime(value).toLocaleDateString(LOCALE, { timeZone: timeZone() })
}

// "14:05".
export function formatClock(value) {
  return parseTime(value).toLocaleTimeString(LOCALE, { timeZone: timeZone(), hour: '2-digit', minute: '2-digit' })
}
