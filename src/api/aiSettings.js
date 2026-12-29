import { apiFetch } from './client'

// AI settings: the organization context that administrators write for every AI, and what every AI is told before its
// own prompt (what ACE-X is, from the code, then the organization context).

const BASE = '/api/v1/ai_settings'

export const fetchOrganizationContext = () => apiFetch(`${BASE}/organization_context`)

export const saveOrganizationContext = (text) =>
  apiFetch(`${BASE}/organization_context`, { method: 'PUT', body: JSON.stringify({ text }) })

export const fetchGeneralPrompt = () => apiFetch(`${BASE}/general_prompt`)
