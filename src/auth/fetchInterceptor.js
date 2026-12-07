import { API_URL, NAAS_API_URL } from '../config'
import { serviceUrls } from '../services'
import { getUserManager } from './oidc'
import { SESSION_HEADER, sessionId } from './session'

// Whether `url` is on `base`: the same origin and under its path. Compared as
// parsed URLs, not string prefixes, so that https://api.example.net does not
// also match https://api.example.net.attacker.com.
function isUnder(url, base) {
  try {
    const u = new URL(url, window.location.href)
    const b = new URL(base, window.location.href)
    if (u.origin !== b.origin) return false
    const prefix = b.pathname.replace(/\/$/, '')
    return prefix === '' || u.pathname === prefix || u.pathname.startsWith(`${prefix}/`)
  } catch {
    return false
  }
}

// The user's token goes only to ACEX and to the services ACEX names.
const isTrusted = (url) => [API_URL, NAAS_API_URL, ...serviceUrls()].some(base => isUnder(url, base))

export function installFetchInterceptor() {
  const _fetch = window.fetch.bind(window)

  window.fetch = async (input, init = {}) => {
    const url = input instanceof Request ? input.url : String(input)

    const extra = {}

    if (isTrusted(url)) {
      const um = getUserManager()
      if (um) {
        const user = await um.getUser()
        const token = user?.access_token
        if (token) extra.Authorization = `Bearer ${token}`
      }
    }

    // The session id goes to ACEX only, not to the other services the token may go to.
    if (isUnder(url, API_URL)) extra[SESSION_HEADER] = sessionId()

    if (Object.keys(extra).length) {
      const headers = new Headers(input instanceof Request ? input.headers : init.headers)
      for (const [name, value] of Object.entries(extra)) headers.set(name, value)
      if (input instanceof Request) input = new Request(input, { headers })
      else init = { ...init, headers }
    }

    return _fetch(input, init)
  }
}
