import { apiFetch } from './client.js'

// The cache key of everything read about CVEs. A sync, or a person changing a CVE's state, invalidates it.
export const CVES_KEY = ['cves']

// A page of CVEs, each with whether it affects the inventory and what was decided about it. `applicability`, `handling`
// and `assessment` may be several. `applicability_counts` and `handling_counts` say how many CVEs each value has among
// those every other filter matches.
export const fetchCves = ({ applicability = [], handling = [], assessment = [], ...rest } = {}) => {
  const qs = new URLSearchParams()
  for (const [key, values] of Object.entries({ applicability, handling, assessment })) {
    for (const value of values) qs.append(key, value)
  }
  for (const [k, v] of Object.entries(rest)) {
    if (v !== undefined && v !== null && v !== '') qs.append(k, v)
  }
  return apiFetch(`/api/v1/cves?${qs}`)
}

// One CVE in full: NVD's data, the assets whose platform it names, and its state.
export const fetchCve = id => apiFetch(`/api/v1/cves/${id}`)

// What happened to a CVE, the latest first.
export const fetchCveEvents = id => apiFetch(`/api/v1/cves/${id}/events`)

// The whole state, as a person sets it: { assessment, rationale, valid_until }; no assessment is untriaged.
export const setCveState = (id, state) => apiFetch(`/api/v1/cves/${id}/state`, {
  method: 'PUT',
  body: JSON.stringify(state),
})

// The platform products CVEs are loaded for, the inventory's and those people added, each with when it was last
// synced.
export const fetchCveTargets = () => apiFetch('/api/v1/cves/targets')

// Load the CVEs of a CPE product besides those the inventory runs: a whole product, cpe:2.3:<part>:<vendor>:<product>.
export const addCveTarget = cpe => apiFetch('/api/v1/cves/targets', { method: 'POST', body: JSON.stringify({ cpe }) })

// Stop loading the CVEs of a product a person added; those already loaded are kept.
export const removeCveTarget = cpe => apiFetch(`/api/v1/cves/targets?${new URLSearchParams({ cpe })}`, { method: 'DELETE' })

// Bring the CVEs up to date with NVD. Answers the job: a new one, or the sync already under way.
export const syncCves = () => apiFetch('/api/v1/cves/sync', { method: 'POST' })

export const updateNvdApiKey = apiKey => apiFetch('/api/v1/cves/api_key', {
  method: 'PUT',
  body: JSON.stringify({ api_key: apiKey }),
})
