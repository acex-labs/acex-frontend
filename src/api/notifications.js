import { apiFetch } from './client'

// Notification destinations: where ACE-X posts messages, such as a Teams or Slack channel or any webhook. A
// destination's URL, and a webhook's signing key, are sent and never returned; `host` tells destinations apart.

const BASE = '/api/v1/notifications'

export const fetchDestinations = () => apiFetch(`${BASE}/destinations`)

export const createDestination = (data) =>
  apiFetch(`${BASE}/destinations`, { method: 'POST', body: JSON.stringify(data) })

/** Only the fields sent change; send `url` or `secret` only to replace them, `secret` as '' to stop signing. */
export const updateDestination = (id, data) =>
  apiFetch(`${BASE}/destinations/${id}`, { method: 'PATCH', body: JSON.stringify(data) })

export const deleteDestination = (id) => apiFetch(`${BASE}/destinations/${id}`, { method: 'DELETE' })

/** Post a test message to the destination, even a disabled one. Gives the delivery, queued. */
export const testDestination = (id) => apiFetch(`${BASE}/destinations/${id}/test`, { method: 'POST' })

/** The messages sent, the latest first: to a destination, or about a source such as `ai_run` 12. */
export const fetchDeliveries = ({ destinationId, sourceKind, sourceId, limit = 50 } = {}) => {
  const qs = new URLSearchParams(
    Object.entries({ destination_id: destinationId, source_kind: sourceKind, source_id: sourceId, limit })
      .filter(([, v]) => v != null && v !== ''),
  )
  return apiFetch(`${BASE}/deliveries?${qs}`)
}
