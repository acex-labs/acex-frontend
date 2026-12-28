import { apiFetch } from './client'

// AI agents: a persona, its own failover chain of models and its own identity (an OAuth client at the identity
// provider, whose roles decide what the agent may do). The client secret is sent, never returned.

const BASE = '/api/v1/ai_agents'

export const fetchAiAgents = () => apiFetch(BASE)

export const createAiAgent = (data) =>
  apiFetch(BASE, { method: 'POST', body: JSON.stringify(data) })

/** Only the fields sent change; send client_secret only to replace it. */
export const updateAiAgent = (id, data) =>
  apiFetch(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(data) })

export const deleteAiAgent = (id) =>
  apiFetch(`${BASE}/${id}`, { method: 'DELETE' })

/** Get a token as the agent's client: whether it works, and the roles and permissions it gives. Always 200. */
export const verifyAiAgent = (id) =>
  apiFetch(`${BASE}/${id}/verify`, { method: 'POST' })
