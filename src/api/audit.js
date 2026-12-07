import { apiFetch } from './client.js'

// A page of the audit log, the latest first: who did what, and to what. `action` matches from the start ("job." for
// every job action); `q` searches the summary and the subject's name. Needs the permission audit.read.
export const fetchAudit = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null))
  return apiFetch(`/api/v1/audit?${qs}`)
}

// Whether there are usage statistics for this user: the database target is on and the user may read the log.
export const fetchUsageAccess = () => apiFetch('/api/v1/audit/usage/access')

// Active users, visited pages and used functions from `since` until now, without who.
export const fetchUsage = since => apiFetch(`/api/v1/audit/usage?${new URLSearchParams({ since })}`)
