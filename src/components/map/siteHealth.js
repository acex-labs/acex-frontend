// A site's state, from the health the telemetry agents sum up per node (the `health.*` metrics). The same flags and
// the same rule as the generated Grafana dashboards, so that a site is the same colour in both:
//
//   bad        a node is down, or has a hardware fault
//   warn       an interface discards, errors, is full or flaps
//   ok         all that is measured is well
//   silent     measured within the last day, but nothing arrived lately: a problem with collecting
//   unmeasured nothing measures the site
//
// An interface that is down is told, but colours nothing: an access port with nothing plugged in is down, and a
// network has many of them.
//
// A site is judged only by what is measured: one whose nodes are only pinged can be ok without anyone knowing its
// hardware, and its tooltip says what was measured.

export const STATUSES = {
  bad:        { label: 'Down or hardware fault' },
  warn:       { label: 'Degraded' },
  ok:         { label: 'Ok' },
  silent:     { label: 'No recent data' },
  unmeasured: { label: 'Not measured' },
}

// How much a state asks to be looked at: the map draws the worse above, larger, and colours a group of sites by its
// worst.
export const SEVERITY = { unmeasured: 0, ok: 1, silent: 2, warn: 3, bad: 4 }

// The flags, worst first, each with how one of them is told.
export const FLAGS = [
  { metric: 'health.unreachable',            status: 'bad',  noun: ['node down', 'nodes down'] },
  { metric: 'health.components_not_ok',      status: 'bad',  noun: ['hardware fault', 'hardware faults'] },
  { metric: 'health.interfaces_discarding',  status: 'warn', noun: ['interface discarding', 'interfaces discarding'] },
  { metric: 'health.interfaces_erroring',    status: 'warn', noun: ['interface with errors', 'interfaces with errors'] },
  { metric: 'health.interfaces_hot',         status: 'warn', noun: ['full link', 'full links'] },
  { metric: 'health.interfaces_flapping',    status: 'warn', noun: ['flapping link', 'flapping links'] },
  { metric: 'health.interfaces_down',        status: 'info', noun: ['interface down', 'interfaces down'] },
]

// What some flags are counted among, per node: the interfaces and the hardware components measured. Read where they
// are collected, so that a count of zero can be told as "0 of 4 312": measured, and clean.
export const TOTALS = ['health.interfaces', 'health.components']

// What a flag tells about: what is measured of a site where it is collected.
const aspectOf = metric =>
  metric === 'health.unreachable' ? 'reachability'
    : metric === 'health.components_not_ok' ? 'hardware'
      : 'interfaces'

// How recent a node's flags must be to be its state now: a few of the agents' rounds.
const NOW = '-5m'
const DAY = '-24h'

// The queries that give each site's flags now, and the nodes that reported now. One row per site each, however many
// nodes and interfaces the network has.
const PER_SITE = { mode: 'instant', aggregate: 'last', group_by: ['site'] }

export function siteHealthQueries(flags, totals = []) {
  return [
    ...[...flags, ...totals].map(metric => ({ ...PER_SITE, metric, start: NOW, series_aggregate: 'sum' })),
    { ...PER_SITE, metric: flags[0], start: NOW, series_aggregate: 'count' },
  ]
}

// The nodes of each site that reported within a day: what tells a silent site from one never measured. It reads a
// day of rows, and changes slowly, so it is asked for less often than the flags.
export function siteSeenQuery(flags) {
  return { ...PER_SITE, metric: flags[0], start: DAY, series_aggregate: 'count' }
}

// Each site's state from the answers to siteHealthQueries and siteSeenQuery (`seen`, absent until it has come), by
// site name; the totals among its counts. Until `seen` has come, a site that does not report now counts as never
// measured.
export function siteHealth(flags, results, seen, totals = []) {
  const measures = [...flags, ...totals]
  const bySite = new Map()
  const site = name => {
    if (!bySite.has(name)) bySite.set(name, { counts: {}, reporting: 0, seen: 0 })
    return bySite.get(name)
  }
  measures.forEach((metric, i) => {
    for (const s of results[i]?.series ?? []) site(s.labels.site).counts[metric] = s.value ?? 0
  })
  for (const s of results[measures.length]?.series ?? []) site(s.labels.site).reporting = s.value ?? 0
  for (const s of seen?.series ?? []) site(s.labels.site).seen = s.value ?? 0
  for (const health of bySite.values()) health.status = statusOf(health)
  return bySite
}

// A site's or a node's state from its flags' counts, and whether it reported now and within a day.
export function statusOf({ counts, reporting, seen }) {
  if (!reporting) return seen ? 'silent' : 'unmeasured'
  const raised = new Set(FLAGS.filter(f => (counts[f.metric] ?? 0) > 0).map(f => f.status))
  if (raised.has('bad')) return 'bad'
  return raised.has('warn') ? 'warn' : 'ok'
}

// The lines of a site's tooltip: each flag raised, with its count.
export function describe(health) {
  return FLAGS
    .filter(f => (health?.counts[f.metric] ?? 0) > 0)
    .map(f => {
      const n = Math.round(health.counts[f.metric])
      return { status: f.status, text: `${n} ${f.noun[n === 1 ? 0 : 1]}` }
    })
}

// What the collected flags tell about a site, e.g. "reachability, interfaces".
export function measuredAspects(flags) {
  return [...new Set(flags.map(aspectOf))]
}
