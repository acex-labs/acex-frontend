import { apiFetch } from './client.js'
import { buildQs } from './queryString.js'

const BASE = '/api/v1/kubernetes'

export const fetchKubernetesClusters = (signal) => apiFetch(`${BASE}/clusters`, { signal })
export const fetchKubernetesCluster = (id, signal) => apiFetch(`${BASE}/clusters/${id}`, { signal })
export const deleteKubernetesCluster = (id) => apiFetch(`${BASE}/clusters/${id}`, { method: 'DELETE' })
export const saveKubernetesCluster = (id, payload) => apiFetch(`${BASE}/clusters${id == null ? '' : `/${id}`}`, {
  method: id == null ? 'POST' : 'PATCH',
  body: JSON.stringify(payload),
})
export const fetchKubernetesNodes = (id, signal) => apiFetch(`${BASE}/clusters/${id}/nodes`, { signal })
export const fetchKubernetesWorkloads = (id, signal) => apiFetch(`${BASE}/clusters/${id}/workloads`, { signal })
export const fetchKubernetesAgents = (signal) => apiFetch(`${BASE}/agents`, { signal })
export const saveKubernetesAgent = (id, payload) => apiFetch(`${BASE}/agents${id == null ? '' : `/${id}`}`, {
  method: id == null ? 'POST' : 'PATCH',
  body: JSON.stringify(payload),
})
export const deleteKubernetesAgent = (id) => apiFetch(`${BASE}/agents/${id}`, { method: 'DELETE' })
export const generateKubernetesAgentToken = (id) => apiFetch(`${BASE}/agents/${id}/token`, { method: 'POST' })
export const fetchKubernetesComponents = (signal) => apiFetch(`${BASE}/components`, { signal })
export const fetchKubernetesPolicies = (id, signal) => apiFetch(`${BASE}/components/${id}/policies`, { signal })
export const fetchKubernetesVersions = (filters, signal) => {
  const query = buildQs(filters)
  return apiFetch(`${BASE}/versions${query ? `?${query}` : ''}`, { signal })
}
