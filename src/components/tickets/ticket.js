// Tickets: what their statuses, priorities and lists are called, and how they look.

export const READ_PERMISSION = 'tickets.read'
export const WRITE_PERMISSION = 'tickets.write'

export const VIEWS = [
  { key: 'assigned', label: 'Assigned to me' },
  { key: 'requested', label: 'Asked by me' },
  { key: 'open', label: 'Open' },
  { key: 'all', label: 'All' },
]

export const STATUSES = [
  { value: 'open', label: 'Open', cls: 'bg-brand/10 text-brand' },
  { value: 'in_progress', label: 'In progress', cls: 'bg-warn/10 text-warn-ink' },
  { value: 'waiting', label: 'Waiting', cls: 'bg-surface-hi text-subtle border border-edge' },
  { value: 'resolved', label: 'Resolved', cls: 'bg-ok/10 text-ok-ink' },
  { value: 'closed', label: 'Closed', cls: 'bg-surface-hi text-subtle border border-edge' },
]

export const PRIORITIES = [
  { value: 'low', label: 'Low', cls: 'text-subtle' },
  { value: 'normal', label: 'Normal', cls: 'text-content' },
  { value: 'high', label: 'High', cls: 'text-warn-ink' },
  { value: 'critical', label: 'Critical', cls: 'text-bad-ink font-semibold' },
]

export const statusOf = (value) => STATUSES.find(s => s.value === value) ?? { value, label: value, cls: 'bg-surface-hi text-subtle' }
export const priorityOf = (value) => PRIORITIES.find(p => p.value === value) ?? { value, label: value, cls: 'text-content' }

// "bob@acme.se", "NOC (group)", "Grabben (agent)", or who it is assigned to when no one.
export const assigneeText = (assignee) => {
  if (!assignee) return 'No one'
  const name = assignee.name || assignee.ref
  return assignee.kind === 'person' ? name : `${name} (${assignee.kind})`
}

// Where a node or site a ticket concerns is shown in ACE-X.
export const entityLink = (entity) => (entity.kind === 'node' ? `/network/nodes/${entity.ref}` : `/network/sites/${entity.ref}`)

// The assignee as the API takes it: null for no one, or a kind with a ref that is not blank.
export const assigneeValue = (value) => (value?.kind && value.ref.trim() ? { kind: value.kind, ref: value.ref.trim() } : null)
