// A node's hardware components over the last day, one graph each: its power supplies' and fans' states as bands, its
// CPUs' load and its memory pools' fill as lines. As much as is measured; nothing measured, it says so.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchMetricCatalog } from '../../api/metrics'
import { useMetricsQuery } from '../../hooks/useMetricsQuery'
import { COMPONENT_STATUS } from '../dashboard/networkHealth'
import Sparkline from '../dashboard/Sparkline'

const DAY = { start: '-24h', max_points: 96 }
const time = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const points = s => s.timestamps.map((t, i) => ({ t, v: s.values[i] }))
const lastOf = list => list.findLast(p => p.v != null)?.v

// A state over the day, one stretch per point in the colour of the state it was in (the worst of the stretch); a gap
// where nothing came. Hovering a stretch tells its time and state.
function StateBand({ points: band, label }) {
  const [at, setAt] = useState(null)
  return (
    <div className="relative" onPointerLeave={() => setAt(null)}>
      <div className="flex h-3 gap-px rounded-sm overflow-hidden">
        {band.map((p, i) => (
          <span
            key={p.t}
            onPointerEnter={() => setAt(i)}
            className="flex-1"
            style={{ background: p.v == null ? 'transparent' : `var(--status-${COMPONENT_STATUS[p.v] ?? 'silent'})`, opacity: p.v === 1 ? 0.55 : 1 }}
          />
        ))}
      </div>
      {at != null && (
        <div
          className="absolute bottom-full mb-1 px-1.5 py-0.5 rounded bg-surface-hi border border-edge text-[10px] text-content whitespace-nowrap pointer-events-none z-10"
          style={{ left: `${(at / band.length) * 100}%`, transform: 'translateX(-50%)' }}
        >
          <span className="text-subtle">{time(band[at].t)}</span> · {band[at].v == null ? 'no data' : label(band[at].v)}
        </div>
      )}
    </div>
  )
}

function Group({ title, children }) {
  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden">
      <div className="px-4 py-2.5 border-b border-edge text-[10px] font-semibold uppercase tracking-widest text-subtle">{title}</div>
      <div className="p-4 flex flex-col gap-4">{children}</div>
    </div>
  )
}

function Head({ status, name, now }) {
  return (
    <div className="flex items-center gap-2 mb-1.5 text-xs">
      {status && <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: `var(--status-${status})` }} />}
      <span className="text-content flex-1 truncate">{name}</span>
      <span className="text-subtle tabular-nums">{now}</span>
    </div>
  )
}

// `stacked`: in a column of its own, one group under the other.
export default function NodeComponents({ nodeId, stacked = false }) {
  const { data: catalog } = useQuery({ queryKey: ['metrics', 'catalog'], queryFn: fetchMetricCatalog, staleTime: 5 * 60_000, retry: false })
  const collected = new Set((catalog ?? []).filter(m => m.collected).map(m => m.name))
  const states = Object.fromEntries((catalog ?? []).map(m => [m.name, m.states ?? {}]))
  const node = { ...DAY, filter: { node_id: [String(nodeId)] } }
  const parts = [
    { key: 'psus', query: { ...node, metric: 'hardware.psu_status', group_by: ['component'], aggregate: 'max', series_aggregate: 'max' } },
    { key: 'fans', query: { ...node, metric: 'hardware.fan_status', group_by: ['component'], aggregate: 'max', series_aggregate: 'max' } },
    { key: 'cpus', query: { ...node, metric: 'system.cpu_utilization', group_by: ['cpu'] } },
    { key: 'used', query: { ...node, metric: 'system.memory_used', group_by: ['pool'], series_aggregate: 'sum' } },
    { key: 'free', query: { ...node, metric: 'system.memory_free', group_by: ['pool'], series_aggregate: 'sum' } },
  ].filter(p => collected.has(p.query.metric))
  const answer = useMetricsQuery({
    queryKey: ['metrics', 'node-components', nodeId, parts.map(p => p.key)],
    queries: parts.map(p => p.query),
    enabled: !!catalog,
    refetchInterval: 5 * 60_000,
  })
  const of = key => answer.data?.[parts.findIndex(p => p.key === key)]?.series ?? []
  const byName = (label) => (a, b) => a.labels[label].localeCompare(b.labels[label], undefined, { numeric: true })

  if (!catalog || answer.isLoading) return <div className="text-xs text-subtle animate-pulse">Loading components…</div>

  const components = (title, key, metric) => {
    const series = [...of(key)].sort(byName('component'))
    if (!series.length) return null
    const label = v => (states[metric]?.[String(v)] ?? 'unknown').replaceAll('_', ' ')
    return (
      <Group title={`${title} · ${series.length}`}>
        {series.map(s => {
          const band = points(s)
          const now = lastOf(band)
          return (
            <div key={s.labels.component}>
              <Head status={now != null ? COMPONENT_STATUS[now] : null} name={s.labels.component} now={now != null ? label(now) : '—'} />
              <StateBand points={band} label={label} />
            </div>
          )
        })}
      </Group>
    )
  }

  const cpus = [...of('cpus')].sort(byName('cpu'))
  const free = Object.fromEntries(of('free').map(s => [s.labels.pool, s]))
  const pools = of('used').map(s => {
    const f = free[s.labels.pool]
    return {
      name: s.labels.pool,
      points: s.timestamps.map((t, i) => {
        const used = s.values[i]
        const total = used != null && f?.values[i] != null ? used + f.values[i] : null
        return { t, v: total ? (used / total) * 100 : null }
      }),
    }
  })
  const percent = v => `${Math.round(v)}%`

  const groups = [
    components('Power supplies', 'psus', 'hardware.psu_status'),
    components('Fans', 'fans', 'hardware.fan_status'),
    cpus.length > 0 && (
      <Group key="cpus" title={`CPUs · ${cpus.length}`}>
        {cpus.map(s => {
          const line = points(s)
          return (
            <div key={s.labels.cpu}>
              <Head name={`CPU ${s.labels.cpu}`} now={lastOf(line) != null ? percent(lastOf(line)) : '—'} />
              <Sparkline points={line} height={28} format={percent} floor={100} />
            </div>
          )
        })}
      </Group>
    ),
    pools.length > 0 && (
      <Group key="memory" title="Memory">
        {pools.map(p => (
          <div key={p.name}>
            <Head name={p.name} now={lastOf(p.points) != null ? percent(lastOf(p.points)) : '—'} />
            <Sparkline points={p.points} height={28} format={percent} floor={100} />
          </div>
        ))}
      </Group>
    ),
  ].filter(Boolean)

  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-widest text-subtle mb-2">Components, last 24 h</div>
      {groups.length ? <div className={`grid gap-4 items-start ${stacked ? 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-1' : 'grid-cols-1 lg:grid-cols-2 2xl:grid-cols-4'}`}>{groups}</div>
        : <div className="text-xs text-subtle">No hardware component is measured.</div>}
    </div>
  )
}
