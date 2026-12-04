import { apiFetch } from './client.js'

// A page of the audit log, the latest first: who did what, and to what. `action` matches from the start ("job." for
// every job action); `q` searches the summary and the subject's name. Needs the permission audit.read.
export const fetchAudit = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null))
  return apiFetch(`/api/v1/audit?${qs}`)
}
