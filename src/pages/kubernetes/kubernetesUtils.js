export const VERSION_STATUS = {
  unknown: ['Unknown', 'neutral'],
  up_to_date: ['Up to date', 'good'],
  behind: ['Behind', 'warning'],
  ahead: ['Ahead', 'neutral'],
  mixed: ['Mixed', 'warning'],
}
export const TONES = {
  neutral: 'bg-surface-hi text-subtle',
  good: 'bg-emerald-500/10 text-emerald-500',
  warning: 'bg-amber-500/10 text-amber-500',
}
export const CONTROL = 'rounded border border-edge bg-canvas px-2.5 py-1.5 text-xs text-content'
export const BUTTON = 'inline-flex items-center gap-1.5 rounded border border-edge px-2.5 py-1.5 text-xs text-subtle hover:text-content hover:bg-surface-hi disabled:opacity-50'
export const ROW_LINK = 'font-medium text-brand hover:underline'
export const dateTime = (value) => value ? new Date(value).toLocaleString() : '—'
export const clusterName = (clusters, id) => clusters?.find(cluster => cluster.id === id)?.name ?? `Cluster #${id}`
export const clusterPath = (id, tab) => `/kubernetes/clusters/${id}${tab ? `?tab=${tab}` : ''}`
// A cluster is stale when its agent has missed about three polls, which usually means the cluster or agent is offline.
export function clusterHealth(cluster, agent) {
  if (!cluster.last_snapshot_at) return { label: 'Not reported', tone: 'neutral' }
  const age = (Date.now() - new Date(cluster.last_snapshot_at).getTime()) / 1000
  if (age > 3 * (agent?.interval_seconds ?? 300) + 60) return { label: 'Stale', tone: 'warning' }
  return { label: 'Reporting', tone: 'good' }
}
