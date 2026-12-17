import { apiFetch } from './client.js'
import { API_URL } from '../config.js'

export const fetchDesiredConfig = (logicalNodeId) =>
  apiFetch(`/api/v1/inventory/logical_nodes/${logicalNodeId}/configuration`)

// Rendered desired config, with spans tying each block of text to the config component behind it.
export const fetchAnnotatedDesiredConfig = (nodeId) =>
  apiFetch(`/api/v1/inventory/node_instances/${nodeId}/configuration/desired/annotated`)

export const fetchObservedConfig = (nodeId, output = 'rendered') =>
  apiFetch(`/api/v1/inventory/node_instances/${nodeId}/configuration/observed/latest?output=${output}`)
    .then(data => {
      if (data && typeof data.content === 'string' && output === 'rendered')
        return { ...data, content: atob(data.content) }
      return data
    })

export const fetchObservedHistory = (nodeId, limit) =>
  apiFetch(`/api/v1/inventory/node_instances/${nodeId}/configuration/observed${limit ? `?limit=${limit}` : ''}`)

export const fetchObservedById = (nodeId, configId, output = 'rendered') =>
  apiFetch(`/api/v1/inventory/node_instances/${nodeId}/configuration/observed/${configId}`)
    .then(data => {
      if (data && typeof data.content === 'string')
        return { ...data, content: atob(data.content) }
      return data
    })

export const fetchObservedDiff = (nodeId, idA, idB) =>
  apiFetch(`/api/v1/inventory/node_instances/${nodeId}/configuration/observed/diff?a=${idA}&b=${idB}`)

export const AI_UNAVAILABLE_MESSAGE = 'AI features aren\'t enabled for this environment. Ask an administrator to turn on the AI Ops service.'

async function streamAiResponse(url, body, { onToken, onUsage, onNavigate, onToolCall, onPlan, onDone, signal }) {
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new Error(AI_UNAVAILABLE_MESSAGE)
  }
  // 404/502/503 typically mean the ai_ops service isn't deployed or running behind the gateway.
  if ([404, 502, 503].includes(res.status)) throw new Error(AI_UNAVAILABLE_MESSAGE)
  if (!res.ok) throw new Error(`API error ${res.status}`)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  const processLine = (line) => {
    if (!line.startsWith('data: ')) return
    try {
      const d = JSON.parse(line.slice(6))
      if (d.content) onToken(d.content)
      else if (d.usage) {
        console.debug('[AI] usage event received:', d.usage)
        onUsage?.(d.usage)
      }
      else if (d.navigate) onNavigate?.(d.navigate)
      else if (d.tool_call) onToolCall?.(d.tool_call)
      else if (d.plan) onPlan?.(d.plan)
    } catch {}
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) processLine(line)
  }
  // Flush any trailing event that arrived without a final newline
  buffer += decoder.decode()
  if (buffer.trim()) processLine(buffer.trim())
  onDone?.()
}

export async function streamConfigAnalysis({ task, diff, nodeHostname, snapAHash, snapBHash, snapATimestamp, snapBTimestamp, model, onToken, onUsage, onToolCall, onPlan, onDone, signal }) {
  return streamAiResponse(
    `${API_URL}/api/v1/ai_ops/ai/config_analysis/`,
    {
      task, diff,
      node_hostname: nodeHostname,
      snap_a_hash: snapAHash, snap_b_hash: snapBHash,
      snap_a_timestamp: snapATimestamp, snap_b_timestamp: snapBTimestamp,
      ...(model ? { model } : {}),
    },
    { onToken, onUsage, onToolCall, onPlan, onDone, signal },
  )
}

export async function streamAsk({ prompt, messages, context, model, onToken, onUsage, onNavigate, onToolCall, onPlan, onDone, signal }) {
  return streamAiResponse(
    `${API_URL}/api/v1/ai_ops/ai/ask`,
    { prompt, messages, ...(context ? { context } : {}), ...(model ? { model } : {}) },
    { onToken, onUsage, onNavigate, onToolCall, onPlan, onDone, signal },
  )
}

export const fetchIntentDiff = (nodeId) =>
  apiFetch(`/api/v1/inventory/node_instances/${nodeId}/configuration/intent_diff`)

// The changes of nodes' configuration, the latest first: each a new snapshot, with the one before it (`previous_hash`
// null for a node's first), where it came from (`source`: apply, shadow or initial; null for those stored before the
// source was) and, for one applied by a job, the job and who ordered it. `site` matches a part of a site's name, so a
// caller wanting one site keeps the rows whose `site` is it.
export const fetchConfigChanges = ({ site, since, limit = 50 } = {}) => {
  const qs = new URLSearchParams(Object.entries({ site, since, limit }).filter(([, v]) => v != null && v !== ''))
  return apiFetch(`/api/v1/operations/configuration/changes?${qs}`)
}
