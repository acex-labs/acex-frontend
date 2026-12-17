// A hardware component's state (the catalog's states of hardware.fan_status and psu_status, by severity) as a state
// of the app: ok is well, unknown is not heard from, warning is degraded, critical and failed are faults; one not
// present is not there.
export const COMPONENT_STATUS = { 0: 'unmeasured', 1: 'ok', 2: 'silent', 3: 'warn', 4: 'bad', 5: 'bad' }

// The faults of a node's hardware: its components in a worse state than ok, each by name and the catalog's label of
// its state (`states`), worst first.
export function componentFaults(series, states = {}) {
  return series
    .filter(s => s.value > 1)
    .sort((a, b) => b.value - a.value || a.labels.component.localeCompare(b.labels.component, undefined, { numeric: true }))
    .map(s => ({ component: s.labels.component, state: (states[String(s.value)] ?? 'not ok').replaceAll('_', ' ') }))
}

// The dashboard's live readouts beyond the map: how each health flag went over the last day, and the nodes of one
// site. Flags upward: the whole network is told in counts, one row per hour; a site in its nodes, one row per node.
import { SEVERITY, STATUSES, statusOf, describe } from '../map/siteHealth'

// The trend's range, one point an hour.
const DAY = { start: '-24h', step: '1h' }
// How recent a node's values must be to be its state now, as on the map.
const NOW = '-5m'

// Per flag, its sum over all nodes each hour (a node's worst in the hour); and the nodes that reported each hour. Of
// one site's nodes with `site`.
export function trendQueries(flags, site = null) {
  const day = site ? { ...DAY, filter: { site: [site] } } : DAY
  return [
    ...flags.map(metric => ({ ...day, metric, aggregate: 'max', series_aggregate: 'sum' })),
    { ...day, metric: flags[0], aggregate: 'last', series_aggregate: 'count' },
  ]
}

// The answers to trendQueries as points ({ t, v }), by metric; the nodes reporting under 'reporting'.
export function trends(flags, results) {
  const points = result => {
    const s = result?.series?.[0]
    return s ? s.timestamps.map((t, i) => ({ t, v: s.values[i] })) : []
  }
  return {
    ...Object.fromEntries(flags.map((metric, i) => [metric, points(results[i])])),
    reporting: points(results[flags.length]),
  }
}

// The queries for one site's nodes: each flag per node now, which nodes reported within a day, their latency, CPU and
// uptime now, and the site's latency and loss over `span` (the last hour, or the last day on the site's page). Only
// what is collected is asked for.
const SPANS = { '-1h': 30, '-24h': 96 }

export class SiteNodesQuery {
  constructor(site, flags, collected, span = '-1h') {
    this.site = site
    this.flags = flags
    const perNode = { mode: 'instant', filter: { site: [site] }, group_by: ['node', 'node_id'] }
    this.parts = [
      ...flags.map(metric => ({ key: metric, query: { ...perNode, metric, start: NOW, aggregate: 'last', series_aggregate: 'sum' } })),
      { key: 'seen', query: { ...perNode, metric: flags[0], start: '-24h', aggregate: 'count', series_aggregate: 'sum' } },
      { key: 'latency', query: { ...perNode, metric: 'reachability.latency', start: NOW, aggregate: 'mean' } },
      { key: 'uptime', query: { ...perNode, metric: 'system.uptime', start: NOW, aggregate: 'last' } },
      ...['fan_status', 'psu_status'].map(field => ({
        key: field,
        query: { ...perNode, group_by: ['node', 'node_id', 'component'], metric: `hardware.${field}`, start: NOW, aggregate: 'last', series_aggregate: 'last' },
      })),
      { key: 'cpu', query: { ...perNode, metric: 'system.cpu_utilization', start: NOW, aggregate: 'mean' } },
      { key: 'latencyTrend', query: { metric: 'reachability.latency', start: span, max_points: SPANS[span], filter: { site: [site] } } },
      { key: 'lossTrend', query: { metric: 'reachability.packet_loss', start: span, max_points: SPANS[span], filter: { site: [site] } } },
    ].filter(p => collected.has(p.query.metric))
  }

  queries() {
    return this.parts.map(p => p.query)
  }

  // The site's nodes, from the inventory (`inventory`, its node instances) and from what reported, matched by
  // node_id: a node that reports but is not in the inventory is still one of the site's. Worst first, then by name.
  nodes(results, inventory, states = {}) {
    const answer = Object.fromEntries(this.parts.map((p, i) => [p.key, results[i]]))
    // A node is its node_id, which every value is tagged with: the inventory's hostname names it, and a value
    // whose node_id the inventory lacks is a node of its own, by the name it was collected under.
    const nodes = new Map(inventory.map(n => [String(n.id), { name: n.hostname, id: n.id, role: n.role, counts: {} }]))
    const node = labels => {
      const key = labels.node_id ?? `name:${labels.node}`
      if (!nodes.has(key)) nodes.set(key, { name: labels.node, id: labels.node_id ?? null, counts: {} })
      return nodes.get(key)
    }
    this.flags.forEach(metric => {
      for (const s of answer[metric]?.series ?? []) {
        const n = node(s.labels)
        n.counts[metric] = s.value ?? 0
        n.reporting = 1
      }
    })
    for (const s of answer.seen?.series ?? []) node(s.labels).seen = s.value ?? 0
    for (const s of answer.latency?.series ?? []) node(s.labels).latency = s.value
    for (const s of answer.uptime?.series ?? []) node(s.labels).uptime = s.value
    for (const s of answer.cpu?.series ?? []) node(s.labels).cpu = s.value
    // Each node's components apart: many nodes have a "Fan 2".
    for (const field of ['fan_status', 'psu_status']) {
      const byNode = new Map()
      for (const s of answer[field]?.series ?? []) {
        const n = node(s.labels)
        byNode.set(n, [...(byNode.get(n) ?? []), s])
      }
      for (const [n, series] of byNode) n.faults = [...(n.faults ?? []), ...componentFaults(series, states[`hardware.${field}`])]
    }
    for (const n of nodes.values()) n.status = statusOf({ counts: n.counts, reporting: n.reporting ?? 0, seen: n.seen ?? 0 })
    return [...nodes.values()].sort((a, b) => SEVERITY[b.status] - SEVERITY[a.status] || a.name.localeCompare(b.name))
  }

  trend(results, key) {
    const i = this.parts.findIndex(p => p.key === key)
    const s = i < 0 ? null : results[i]?.series?.[0]
    return s ? s.timestamps.map((t, j) => ({ t, v: s.values[j] })) : null
  }
}

// A duration in seconds, as its largest unit: "3 d", "5 h", "12 min".
export function since(seconds) {
  if (seconds == null) return null
  if (seconds >= 86_400) return `${Math.floor(seconds / 86_400)} d`
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} h`
  return `${Math.max(1, Math.floor(seconds / 60))} min`
}

export const siteName = site => site.display_name || site.name

// What is wrong with one node, in a line: as `told`, but a node is not "1 node down", it is unreachable; and its
// hardware faults by name ("Fan 2 warning") where its components are known (`faults`).
export const toldNode = node => describe(node)
  .map(l => (l.text === '1 node down' ? 'Unreachable'
    : /hardware fault/.test(l.text) && node.faults?.length ? node.faults.map(f => `${f.component} ${f.state}`).join(', ')
      : l.text))
  .join(' · ') || STATUSES[node?.status ?? 'unmeasured'].label

// What is wrong, in a line: the flags raised, or the state.
export const told = health => describe(health).map(l => l.text).join(' · ') || STATUSES[health?.status ?? 'unmeasured'].label

// A share, or a dash when nothing is measured.
export const pct = v => (v == null ? '—' : `${Math.round(v)}%`)

// The dashboard's status cards: the two flags that make a site red, each its own; the interface flags that make it
// orange, as one. An interface down is not among them: it colours nothing, and an access port with nothing plugged
// in is down. A card's count is the sum of its flags' counts; picked, the map's card lists the sites where any is
// raised, and each site tells which. `among` is what the count is of: the nodes reporting, or a total the agents
// count (TOTALS), told when it is collected.
export const STATUS_CARDS = [
  { key: 'down', title: 'Nodes down', status: 'bad', metrics: ['health.unreachable'], noun: 'nodes down', among: null },
  {
    key: 'hardware', title: 'Hardware', status: 'bad', metrics: ['health.components_not_ok'], noun: 'hardware faults',
    among: { metric: 'health.components', noun: 'components' },
  },
  {
    key: 'interfaces', title: 'Interfaces', status: 'warn', noun: 'interface issues',
    metrics: ['health.interfaces_discarding', 'health.interfaces_erroring', 'health.interfaces_hot', 'health.interfaces_flapping'],
    among: { metric: 'health.interfaces', noun: 'interfaces' },
  },
]

// A card's count at one site's (or node's) health.
export const cardCount = (card, health) => card.metrics.reduce((sum, m) => sum + (health?.counts[m] ?? 0), 0)

// A card's trend: its flags' points summed hour by hour; an hour with none of them is a gap.
export function cardTrend(card, trends) {
  const series = card.metrics.map(m => trends?.[m]).filter(Boolean)
  if (!series.length) return null
  return series[0].map((p, i) => {
    const values = series.map(s => s[i]?.v).filter(v => v != null)
    return { t: p.t, v: values.length ? values.reduce((a, b) => a + b, 0) : null }
  })
}

// How long a trend has been clean: since the end of the last hour anything was raised. Null while it is raised now.
export function cleanFor(points, now = Date.now()) {
  if (!points?.length) return null
  const last = points.findLastIndex(p => (p.v ?? 0) > 0)
  if (last < 0) return 'Clean 24 h+'
  const hours = Math.floor((now - (points[last].t + 3_600_000)) / 3_600_000)
  return hours < 1 ? 'Clean < 1 h' : `Clean for ${hours} h`
}

export const many = n => Math.round(n).toLocaleString()
