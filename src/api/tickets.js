import { apiFetch } from './client'

// Tickets, through the installation's ticket provider (ACE-X itself, Fuji, ...): ACE-X keeps no copy of them.

const BASE = '/api/v1/tickets'
const enc = encodeURIComponent

export const fetchTicketProvider = () => apiFetch(`${BASE}/provider`)

export const fetchTickets = ({ view = 'assigned', limit = 50, cursor } = {}) => {
  const params = new URLSearchParams({ view, limit: String(limit) })
  if (cursor) params.set('cursor', cursor)
  return apiFetch(`${BASE}?${params}`)
}

export const fetchTicket = (id) => apiFetch(`${BASE}/${enc(id)}`)

export const fetchTicketEvents = (id) => apiFetch(`${BASE}/${enc(id)}/events`)

export const createTicket = (body) => apiFetch(BASE, { method: 'POST', body: JSON.stringify(body) })

export const updateTicket = (id, body) =>
  apiFetch(`${BASE}/${enc(id)}`, { method: 'PATCH', body: JSON.stringify(body) })

export const commentTicket = (id, text, visibility = 'public') =>
  apiFetch(`${BASE}/${enc(id)}/comments`, { method: 'POST', body: JSON.stringify({ text, visibility }) })

export const fetchAssignees = (q = '') => apiFetch(`${BASE}/assignees?q=${enc(q)}`)

export const fetchTicketRules = () => apiFetch(`${BASE}/notification_rules`)

export const saveTicketRules = (rules) =>
  apiFetch(`${BASE}/notification_rules`, { method: 'PUT', body: JSON.stringify(rules) })
