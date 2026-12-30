import { apiFetch } from './client'
import { API_URL } from '../config.js'

// The tasks AI agents are given. The API calls each one a run: the agent works on it a step at a time (one model round
// and the tool calls it made) and ends it with a report. Runs are shared: whoever may read them reads all of them.

const BASE = '/api/v1/ai_runs'

/** Give the agent a task now. The run is queued and goes on by itself. */
/** `destinationIds`: where its report goes, whatever its severity; left out, the agent's destinations. */
export const startAiRun = (agentId, task, destinationIds) =>
  apiFetch(`/api/v1/ai_agents/${agentId}/runs`, {
    method: 'POST',
    body: JSON.stringify({ task, ...(destinationIds ? { destination_ids: destinationIds } : {}) }),
  })

/** Runs, the latest first: `{ items, total, limit, offset }`. */
export const fetchAiRuns = ({ agentId, state, limit = 100, offset = 0 } = {}) => {
  const qs = new URLSearchParams(
    Object.entries({ agent_id: agentId, state, limit, offset }).filter(([, v]) => v != null && v !== ''),
  )
  return apiFetch(`${BASE}?${qs}`)
}

/** A run with its report and the nodes, sites and regions it asked about. */
export const fetchAiRun = (id) => apiFetch(`${BASE}/${id}`)

/** The run's transcript after entry `after`, in order: `[{ seq, step, kind, data, created_at }]`. */
export const fetchAiRunEvents = (id, { after = 0, limit = 1000 } = {}) =>
  apiFetch(`${BASE}/${id}/events?after=${after}&limit=${limit}`)

/** The run's whole transcript, read a page at a time. */
export async function fetchAllAiRunEvents(id, pageSize = 1000) {
  const entries = []
  for (;;) {
    const page = await fetchAiRunEvents(id, { after: entries.at(-1)?.seq ?? 0, limit: pageSize })
    entries.push(...page)
    if (page.length < pageSize) return entries
  }
}

/** Stop a run between its steps. */
export const cancelAiRun = (id) => apiFetch(`${BASE}/${id}/cancel`, { method: 'POST' })

/**
 * Read the run's transcript as server-sent events, from after entry `after`, until the run has ended or `signal`
 * aborts. Each entry is given to `onEntry` once: `{ seq, step, kind, data, created_at }`. Resolves when the stream
 * ends; a caller whose run is still going reconnects from the last seq it got.
 */
export async function followAiRun(id, { after = 0, onEntry, signal }) {
  const res = await fetch(`${API_URL}${BASE}/${id}/stream?after=${after}`, { signal })
  if (!res.ok) {
    const err = new Error(`API error ${res.status}`)
    err.status = res.status
    throw err
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const flush = (block) => {
    const data = block.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
    if (data) onEntry(JSON.parse(data))
  }
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() ?? ''
    blocks.forEach(flush)
  }
  buffer += decoder.decode()
  if (buffer.trim()) flush(buffer)
}
