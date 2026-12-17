import { apiFetch } from './client.js'
import { API_URL } from '../config.js'

const query = params =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null))

// Raw commands, run in order on each node; answers the run.
export const executeCommands = (nodeIds, commands) =>
  apiFetch('/api/v1/operations/execute', {
    method: 'POST',
    body: JSON.stringify({ node_ids: nodeIds, commands }),
  })

// Every action, from devkit's one list: its label, the JSON schemas of its params and result, and its rows.
export const fetchActions = () => apiFetch('/api/v1/operations/actions')

// An abstract action (e.g. "ping") with its params on each node; answers the run.
export const runAction = (action, nodeIds, params) =>
  apiFetch(`/api/v1/operations/actions/${action}`, {
    method: 'POST',
    body: JSON.stringify({ node_ids: nodeIds, params }),
  })

// A plan: on each node, the patch that brings its configuration at `paths` to the desired state, rendered from a
// live read; with `prune`, removing what desired doesn't declare there too. Nothing is sent. Answers the run.
export const renderPatch = (nodeIds, paths, prune) =>
  apiFetch('/api/v1/operations/patch/render', {
    method: 'POST',
    body: JSON.stringify({ node_ids: nodeIds, paths, prune }),
  })

// The shape of the configuration tree a patch's paths walk: branches, components, collections and attributes.
export const fetchConfigTree = () => apiFetch('/api/v1/operations/patch/tree')

// Sends a plan's patches to the nodes chosen from it; each is patched only if it still renders the plan's patch.
// With rollbackOnFailure a push that fails partway is put back as the node was before it.
export const applyPatch = (planId, nodeIds, rollbackOnFailure = false) =>
  apiFetch('/api/v1/operations/patch/apply', {
    method: 'POST',
    body: JSON.stringify({ plan_id: planId, node_ids: nodeIds, rollback_on_failure: rollbackOnFailure }),
  })

// A plan that puts each node back as it was before an apply run, within what the run touched. Nothing is sent: the
// plan is applied like any other. Answers the run.
export const rollbackRun = (runId, nodeIds) =>
  apiFetch('/api/v1/operations/patch/rollback', {
    method: 'POST',
    body: JSON.stringify({ run_id: runId, node_ids: nodeIds }),
  })

// Runs, newest first; kind is "execute", "actions" or "patch".
export const fetchRuns = (params = {}) => apiFetch(`/api/v1/operations/runs?${query(params)}`)

// One run with every node's response, sorted by hostname.
export const fetchRun = id => apiFetch(`/api/v1/operations/runs/${id}`)

// Saves the run's report as a file in the browser.
export async function downloadReport(id, format) {
  const res = await fetch(`${API_URL}/api/v1/operations/runs/${id}/report?format=${format}`)
  if (!res.ok) throw new Error(`API error ${res.status}`)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = `run-${id}.${format}`
  link.click()
  URL.revokeObjectURL(link.href)
}

// The NEDs with what each supports, to know which nodes an operation can run on.
export const fetchNeds = () => apiFetch('/api/v1/neds')
