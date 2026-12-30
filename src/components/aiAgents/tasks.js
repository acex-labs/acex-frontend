// What the task pages share. The UI calls what an agent is given a task; the API calls it a run.

export const RUN_PERMISSION = 'ai.agents.run'
export const READ_PERMISSION = 'ai.agents.runs.read'
export const ASSIGN_HINT = `Assigning tasks needs the permission ${RUN_PERMISSION}.`

// A task's state, as the API names it, and how it reads.
export const TASK_STATES = {
  queued: { label: 'Queued', cls: 'bg-surface-hi text-subtle border border-edge' },
  running: { label: 'Working', cls: 'bg-brand/10 text-brand' },
  waiting: { label: 'Waiting', cls: 'bg-brand/10 text-brand' },
  succeeded: { label: 'Done', cls: 'bg-ok/10 text-ok-ink' },
  failed: { label: 'Failed', cls: 'bg-bad/10 text-bad-ink' },
  stopped: { label: 'Stopped', cls: 'bg-warn/10 text-warn-ink' },
  cancelled: { label: 'Cancelled', cls: 'bg-surface-hi text-subtle border border-edge' },
}

// The states of a task that is still going.
export const LIVE_STATES = ['queued', 'running', 'waiting']
export const isLive = (task) => LIVE_STATES.includes(task?.state)

export const SEVERITIES = {
  ok: { label: 'OK', cls: 'bg-ok/10 text-ok-ink' },
  info: { label: 'Info', cls: 'bg-brand/10 text-brand' },
  warning: { label: 'Warning', cls: 'bg-warn/10 text-warn-ink' },
  critical: { label: 'Critical', cls: 'bg-bad/10 text-bad-ink' },
}

// How often a list or a task still going is read again, in ms.
export const LIVE_REFRESH = 3000

// "1.2k", "3.4M"
export function compact(n) {
  if (n == null) return '—'
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`
  return String(n)
}

// "45 s", "3 min 20 s", "1 h 5 min": from start to end, or to now while it goes on.
export function duration(from, to) {
  if (!from) return '—'
  const seconds = Math.max(0, Math.round(((to ? new Date(to) : new Date()) - new Date(from)) / 1000))
  if (seconds < 60) return `${seconds} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min${seconds % 60 ? ` ${seconds % 60} s` : ''}`
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
}

export const tokensOf = (task) => (task?.prompt_tokens ?? 0) + (task?.completion_tokens ?? 0)

export const costText = (task) => (task?.cost != null ? `${task.cost.toFixed(task.cost < 1 ? 3 : 2)} ${task.currency ?? ''}`.trim() : null)

// A tool's output as the model read it: its JSON when it is JSON, and the error it reports, if any.
export function toolOutput(text) {
  try {
    const value = JSON.parse(text)
    const error = value && typeof value === 'object' && !Array.isArray(value) && typeof value.error === 'string' ? value.error : null
    return { pretty: JSON.stringify(value, null, 2), error }
  } catch {
    return { pretty: text, error: null }
  }
}

// A tool call's arguments in one line: `node_id=7, site=sto1`.
export function argumentsText(call) {
  const args = call.arguments
  if (!args) return call.raw_arguments || ''
  return Object.entries(args)
    .map(([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(', ')
}
