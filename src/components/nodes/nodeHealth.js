// One node's live readouts: its health flags now, its reachability, CPU and memory over the day, its uptime, and each
// of its interfaces now. Every query is the node's own, by its node_id.
import { SEVERITY, TOTALS, statusOf } from '../map/siteHealth'
import { COMPONENT_STATUS, componentFaults } from '../dashboard/networkHealth'

const NOW = '-5m'
const DAY = { start: '-24h', max_points: 96 }

// An interface's state, worst first: one dropping, erroring or full is degraded; one down while enabled is told in grey,
// as on the map (an access port with nothing plugged in is down); one shut is out of the count.
export const INTERFACE_STATES = {
  warn:       'Degraded',
  silent:     'Down',
  ok:         'Up',
  unmeasured: 'Shut',
}
// Above this share of its speed, in or out, an interface is full.
const FULL = 80

export class NodeLiveQuery {
  constructor(nodeId, flags, collected) {
    this.flags = flags
    const node = { filter: { node_id: [String(nodeId)] } }
    const now = { ...node, mode: 'instant', start: NOW }
    const perInterface = { ...now, group_by: ['interface'] }
    const totals = TOTALS.filter(t => collected.has(t))
    this.parts = [
      ...[...flags, ...totals].map(metric => ({ key: metric, query: { ...now, metric, aggregate: 'last', series_aggregate: 'sum' } })),
      flags.length && { key: 'seen', query: { ...node, mode: 'instant', start: '-24h', metric: flags[0], aggregate: 'count', series_aggregate: 'sum' } },
      { key: 'latency', query: { ...node, ...DAY, metric: 'reachability.latency' } },
      { key: 'loss', query: { ...node, ...DAY, metric: 'reachability.packet_loss' } },
      { key: 'cpu', query: { ...node, ...DAY, metric: 'system.cpu_utilization' } },
      // Memory as the share used of all pools, from what is used and free: what every platform reports.
      { key: 'usedDay', query: { ...node, ...DAY, metric: 'system.memory_used', series_aggregate: 'sum' } },
      { key: 'freeDay', query: { ...node, ...DAY, metric: 'system.memory_free', series_aggregate: 'sum' } },
      { key: 'uptime', query: { ...now, metric: 'system.uptime', aggregate: 'last' } },
      { key: 'fans', query: { ...now, group_by: ['component'], metric: 'hardware.fan_status', aggregate: 'last', series_aggregate: 'last' } },
      { key: 'psus', query: { ...now, group_by: ['component'], metric: 'hardware.psu_status', aggregate: 'last', series_aggregate: 'last' } },
      { key: 'cpus', query: { ...now, group_by: ['cpu'], metric: 'system.cpu_utilization', aggregate: 'mean' } },
      { key: 'used', query: { ...now, group_by: ['pool'], metric: 'system.memory_used', aggregate: 'last', series_aggregate: 'sum' } },
      { key: 'free', query: { ...now, group_by: ['pool'], metric: 'system.memory_free', aggregate: 'last', series_aggregate: 'sum' } },
      { key: 'oper', query: { ...perInterface, metric: 'interface.oper_status', aggregate: 'last', series_aggregate: 'last' } },
      { key: 'admin', query: { ...perInterface, metric: 'interface.admin_status', aggregate: 'last', series_aggregate: 'last' } },
      { key: 'speed', query: { ...perInterface, metric: 'interface.speed', aggregate: 'last', series_aggregate: 'last' } },
      { key: 'in', query: { ...perInterface, metric: 'interface.in_utilization', aggregate: 'mean' } },
      { key: 'out', query: { ...perInterface, metric: 'interface.out_utilization', aggregate: 'mean' } },
      ...['in_errors', 'out_errors', 'in_discards', 'out_discards'].map(counter => ({
        key: counter, query: { ...perInterface, metric: `interface.${counter}`, transform: 'rate', aggregate: 'mean', series_aggregate: 'sum' },
      })),
    ].filter(part => part && collected.has(part.query.metric))
  }

  queries() {
    return this.parts.map(p => p.query)
  }

  // The answers by part.
  answer(results) {
    return Object.fromEntries(this.parts.map((p, i) => [p.key, results[i]]))
  }

  // The share of memory used over the day, point by point; a point missing either part is a gap.
  memory(answer) {
    const used = answer.usedDay?.series?.[0]
    const free = answer.freeDay?.series?.[0]
    if (!used || !free) return null
    return used.timestamps.map((t, i) => {
      const u = used.values[i]
      const f = free.values[i]
      return { t, v: u != null && f != null && u + f > 0 ? (u / (u + f)) * 100 : null }
    })
  }

  points(answer, key) {
    const s = answer[key]?.series?.[0]
    return s ? s.timestamps.map((t, i) => ({ t, v: s.values[i] })) : null
  }

  // The node's health now, as a site's: its flags' counts, its state from them, and its hardware faults by name.
  health(answer, states = {}) {
    const counts = {}
    let reporting = 0
    for (const metric of [...this.flags, ...TOTALS]) {
      const s = answer[metric]?.series?.[0]
      if (s) {
        counts[metric] = s.value ?? 0
        if (this.flags.includes(metric)) reporting = 1
      }
    }
    const seen = answer.seen?.series?.[0]?.value ?? 0
    const faults = [
      ...componentFaults(answer.psus?.series ?? [], states['hardware.psu_status']),
      ...componentFaults(answer.fans?.series ?? [], states['hardware.fan_status']),
    ]
    return { counts, reporting, seen, faults, status: statusOf({ counts, reporting, seen }) }
  }

  // What the node's hardware is made of, as far as it is measured: its power supplies and fans, each with its state
  // (`states`, the catalog's labels); its CPUs, each with its load now; and its memory pools, how full each is.
  hardware(answer, states = {}) {
    const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })
    const components = (key, metric) => (answer[key]?.series ?? []).map(s => ({
      name: s.labels.component,
      status: COMPONENT_STATUS[s.value] ?? 'silent',
      state: (states[metric]?.[String(s.value)] ?? 'unknown').replaceAll('_', ' '),
    })).sort(byName)
    const free = Object.fromEntries((answer.free?.series ?? []).map(s => [s.labels.pool, s.value]))
    return {
      psus: components('psus', 'hardware.psu_status'),
      fans: components('fans', 'hardware.fan_status'),
      cpus: (answer.cpus?.series ?? []).map(s => ({ name: `CPU ${s.labels.cpu}`, load: s.value })).sort(byName),
      memory: (answer.used?.series ?? []).map(s => {
        const total = s.value + (free[s.labels.pool] ?? 0)
        return { name: s.labels.pool, used: s.value, total, share: total ? (s.value / total) * 100 : null }
      }).sort(byName),
    }
  }

  // Each interface now, those to look at first, then by name as a person counts (Gi1/0/2 before Gi1/0/10).
  interfaces(answer) {
    const byName = new Map()
    const of = name => {
      if (!byName.has(name)) byName.set(name, { name })
      return byName.get(name)
    }
    for (const key of ['oper', 'admin', 'speed', 'in', 'out', 'in_errors', 'out_errors', 'in_discards', 'out_discards']) {
      for (const s of answer[key]?.series ?? []) of(s.labels.interface)[key] = s.value
    }
    const interfaces = [...byName.values()].map(i => {
      const errors = (i.in_errors ?? 0) + (i.out_errors ?? 0)
      const discards = (i.in_discards ?? 0) + (i.out_discards ?? 0)
      const full = Math.max(i.in ?? 0, i.out ?? 0) >= FULL
      const state = i.admin === 2 ? 'unmeasured'
        : errors > 0 || discards > 0 || full ? 'warn'
          : i.oper != null && i.oper !== 1 ? 'silent'
            : 'ok'
      return { ...i, errors, discards, full, state }
    })
    return interfaces.sort((a, b) => SEVERITY[b.state] - SEVERITY[a.state]
      || a.name.localeCompare(b.name, undefined, { numeric: true }))
  }
}
