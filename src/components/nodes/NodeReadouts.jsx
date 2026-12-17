// A node's live readouts: its state now in a row of cards, each of its interfaces, and the changes of its
// configuration.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchObservedHistory } from '../../api/config'
import { configurationParts } from '../compliance/compliance'
import { timeAgo } from '../cve/cve'
import { many, since } from '../dashboard/networkHealth'
import { StatusCard, ComplianceCard } from '../dashboard/cards'
import Sparkline from '../dashboard/Sparkline'
import { Panel } from '../sites/SiteReadouts'
import ChangePreview, { ChangeSource } from '../sites/ChangePreview'
import { INTERFACE_STATES } from './nodeHealth'

// A share of a resource above this is told in the warning colour.
const BUSY = 90

// What a trend says now: its last value, when it came within the last few rounds; an older one is not now.
const RECENT = 10 * 60_000
const now = points => {
  const p = points?.findLast(point => point.v != null)
  return p && Date.now() - p.t < RECENT ? p.v : null
}

function Trend({ points, colour = 'var(--subtle)', format }) {
  return points ? <div className="w-full"><Sparkline points={points} colour={colour} height={22} format={format} /></div> : null
}

// The node's state in cards: reachable and how quickly, its CPU and memory, its interfaces and hardware against what
// is measured of them, and its configuration's compliance. Pressing the interfaces card keeps the table to those to
// look at (`picked`).
export function NodeCards({ live, intent, picked, onPick, onOpenHardware }) {
  const health = live.health
  const measured = !!health?.reporting
  const latency = now(live.latency)
  const loss = now(live.loss)
  const cpu = now(live.cpu)
  const memory = now(live.memory)
  // Nothing desired is nothing to comply with: not a hundred percent.
  const desired = intent.data && intent.data.total_desired > 0 ? intent.data : intent.data && { ...intent.data, compliance_percentage: null }
  const down = health?.counts['health.unreachable'] > 0
  const shown = live.interfaces.filter(i => i.state !== 'unmeasured')
  const troubled = shown.filter(i => i.state === 'warn').length
  const notOk = health?.counts['health.components_not_ok']
  const components = health?.counts['health.components']
  const percent = v => `${Math.round(v)}%`
  const busy = v => (v >= BUSY ? 'var(--status-warn)' : 'var(--status-ok)')
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
      <StatusCard
        title="Reachability"
        value={down ? 'Down' : latency != null ? `${latency.toFixed(1)} ms` : '—'}
        measured={measured || latency != null}
        detail={loss != null ? `${loss.toFixed(1)}% loss` : ''}
        dot={down ? 'var(--status-bad)' : latency != null ? 'var(--status-ok)' : null}
        footer={<Trend points={live.latency} colour={down ? 'var(--status-bad)' : undefined} format={v => `${v.toFixed(1)} ms`} />}
      />
      <StatusCard
        title="CPU"
        value={cpu != null ? percent(cpu) : '—'}
        measured={cpu != null || !!live.cpu}
        detail={cpu != null ? 'now' : 'no recent data'}
        dot={cpu != null ? busy(cpu) : null}
        footer={<Trend points={live.cpu} colour={cpu >= BUSY ? 'var(--status-warn)' : undefined} format={percent} />}
      />
      <StatusCard
        title="Memory"
        value={memory != null ? percent(memory) : '—'}
        measured={memory != null || !!live.memory}
        detail={memory != null ? 'now' : 'no recent data'}
        dot={memory != null ? busy(memory) : null}
        footer={<Trend points={live.memory} colour={memory >= BUSY ? 'var(--status-warn)' : undefined} format={percent} />}
      />
      <StatusCard
        title="Interfaces"
        value={shown.length ? troubled : '—'}
        measured={shown.length > 0}
        detail={`of ${many(shown.length)}`}
        hint={`${troubled} of ${shown.length} interfaces dropping, erroring or full`}
        dot={!shown.length ? null : troubled ? 'var(--status-warn)' : 'var(--status-ok)'}
        footer={shown.length > 0 && (
          <span className="text-[11px] text-subtle">
            {shown.filter(i => i.state === 'silent').length} down · {live.interfaces.length - shown.length} shut
          </span>
        )}
        picked={picked === 'interfaces'}
        onPick={() => onPick(picked === 'interfaces' ? null : 'interfaces')}
      />
      <StatusCard
        title="Hardware"
        value={notOk ?? '—'}
        measured={notOk != null}
        detail={components != null ? `of ${components}` : ''}
        hint="Fans and power supplies in a worse state than ok; open the hardware for each over the day"
        onPick={onOpenHardware}
        dot={notOk == null ? null : notOk > 0 ? 'var(--status-bad)' : 'var(--status-ok)'}
        footer={notOk != null && (
          <span className={`text-[11px] truncate ${health.faults?.length ? 'text-content' : 'text-subtle'}`}>
            {health.faults?.length ? health.faults.map(f => `${f.component} ${f.state}`).join(', ') : 'fans and power supplies ok'}
          </span>
        )}
      />
      <ComplianceCard
        title="Configuration"
        to="?tab=configuration&sub=diff"
        summary={desired}
        parts={configurationParts(desired ?? {})}
        of={desired ? `${desired.compliant_count} of ${desired.total_desired}` : ''}
        loading={intent.isLoading}
      />
    </div>
  )
}

// A speed in Mbit/s as people say it: 10G, 1G, 100M.
const speed = mbits => (mbits == null ? '—' : mbits >= 1000 ? `${mbits / 1000}G` : `${mbits}M`)
const perSecond = v => (v == null ? '—' : v === 0 ? '0' : v < 1 ? v.toFixed(2) : Math.round(v).toLocaleString())

function Dot({ state }) {
  return (
    <span
      className="inline-block w-2 h-2 rounded-full shrink-0"
      style={state === 'unmeasured'
        ? { border: '1.5px solid var(--status-unmeasured)' }
        : { background: `var(--status-${state})` }}
    />
  )
}

// A share of the speed: the figure, and a thin bar of it in the state's colour when the link is full.
function Share({ value }) {
  if (value == null) return <span className="text-subtle">—</span>
  return (
    <span className="inline-flex items-center gap-2 justify-end">
      <span className="w-10 h-[3px] rounded-full bg-surface-hi overflow-hidden">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, value)}%`, background: value >= 80 ? 'var(--status-warn)' : 'var(--subtle)' }} />
      </span>
      <span className="tabular-nums w-9 text-right">{Math.round(value)}%</span>
    </span>
  )
}

const COLUMNS = [['', 'left'], ['Interface', 'left'], ['State', 'left'], ['Speed', 'right'], ['In', 'right'], ['Out', 'right'], ['Errors/s', 'right'], ['Discards/s', 'right']]

// The node's interfaces now, those to look at first. However many there are, the table keeps its height and scrolls.
export function NodeInterfaces({ interfaces, loading, picked, onClearPick, className, operStates }) {
  const shown = picked === 'interfaces' ? interfaces.filter(i => i.state === 'warn') : interfaces
  return (
    <Panel
      className={className}
      title={`Interfaces${picked === 'interfaces' ? ' · dropping, erroring or full' : ''}`}
      aside={picked === 'interfaces' && (
        <button onClick={onClearPick} className="text-[11px] text-subtle hover:text-content">Show all {interfaces.length}</button>
      )}
    >
      {loading ? <div className="px-4 py-3 text-xs text-subtle animate-pulse">Loading…</div>
        : shown.length === 0 ? <div className="px-4 py-3 text-xs text-subtle">{interfaces.length ? 'No interface drops, errs or is full.' : 'No interface is measured.'}</div>
          : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-edge sticky top-0 bg-surface">
                  {COLUMNS.map(([h, align], i) => (
                    <th key={h || i} className={`text-[10px] font-semibold uppercase tracking-wider text-subtle py-2 px-3 text-${align}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map(i => (
                  <tr key={i.name} className="border-b border-edge/50 last:border-0">
                    <td className="py-1.5 pl-3 pr-1 w-5"><Dot state={i.state} /></td>
                    <td className="py-1.5 px-3 text-content font-medium whitespace-nowrap">{i.name}</td>
                    <td className="py-1.5 px-3 text-subtle whitespace-nowrap">
                      {i.state === 'warn' ? (
                        <span className="text-content">{[i.errors > 0 && 'errors', i.discards > 0 && 'discards', i.full && 'full'].filter(Boolean).join(' · ')}</span>
                      ) : i.state === 'silent' ? (operStates?.[i.oper] ?? 'down').replaceAll('_', ' ') : INTERFACE_STATES[i.state]}
                    </td>
                    <td className="py-1.5 px-3 text-right tabular-nums text-subtle">{speed(i.speed)}</td>
                    <td className="py-1.5 px-3 text-right text-subtle"><Share value={i.in} /></td>
                    <td className="py-1.5 px-3 text-right text-subtle"><Share value={i.out} /></td>
                    <td className={`py-1.5 px-3 text-right tabular-nums ${i.errors > 0 ? 'text-warn-ink' : 'text-subtle'}`}>{perSecond(i.errors)}</td>
                    <td className={`py-1.5 px-3 text-right tabular-nums ${i.discards > 0 ? 'text-warn-ink' : 'text-subtle'}`}>{perSecond(i.discards)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
    </Panel>
  )
}

// The changes of the node's configuration, the latest first, from its history: each revision and where it came from.
// Pressing one shows the change over the page; from there it opens in the node's history.
export function NodeChanges({ nodeId, hostname, uptime, className }) {
  const [open, setOpen] = useState(null)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['config-history', nodeId],
    queryFn: () => fetchObservedHistory(nodeId),
  })
  const sorted = [...(data ?? [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const changes = sorted.map((snap, i) => ({
    ...snap, node_instance_id: nodeId, hostname, previous_hash: sorted[i + 1]?.hash ?? null,
  }))
  return (
    <Panel
      className={className}
      title="Configuration changes"
      aside={uptime != null && <span className="text-[11px] text-subtle">up {since(uptime)}</span>}
    >
      {isLoading ? <div className="px-4 py-3 text-xs text-subtle animate-pulse">Loading…</div>
        : isError ? <div className="px-4 py-3 text-xs text-subtle">Changes unavailable.</div>
          : changes.length === 0 ? <div className="px-4 py-3 text-xs text-subtle">No configuration collected yet.</div>
            : (
              <div className="py-1">
                {changes.map(c => (
                  <button
                    key={c.id}
                    onClick={() => setOpen(c)}
                    className="w-full flex items-baseline gap-4 px-4 py-1.5 text-left hover:bg-surface-hi transition-colors"
                  >
                    <span className="text-[11px] text-subtle tabular-nums w-20 shrink-0 whitespace-nowrap">{timeAgo(c.created_at)}</span>
                    <span className="text-xs text-subtle min-w-0 truncate"><ChangeSource change={c} /></span>
                  </button>
                ))}
              </div>
            )}
      {open && <ChangePreview change={open} onClose={() => setOpen(null)} />}
    </Panel>
  )
}

const bytes = n => {
  if (n == null) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++ }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`
}

function HardwareGroup({ title, children }) {
  return (
    <div className="px-4 py-2.5 border-b border-edge/60 last:border-0">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">{title}</div>
      {children}
    </div>
  )
}

// A load or fill: a thin bar of it, in the warning colour above BUSY, and the figure.
function Load({ share, label }) {
  return (
    <span className="flex items-center gap-2 min-w-0">
      <span className="w-16 h-[3px] rounded-full bg-surface-hi overflow-hidden shrink-0">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, share ?? 0)}%`, background: share >= BUSY ? 'var(--status-warn)' : 'var(--subtle)' }} />
      </span>
      <span className="text-[11px] text-subtle tabular-nums whitespace-nowrap">{label}</span>
    </span>
  )
}

// What the node's hardware is made of, as it is measured: its power supplies and fans with their states, those not
// ok first in colour; its CPUs with their load; its memory pools, how full. Nothing measured, it says so.
export function NodeHardware({ hardware, className, onOpen }) {
  const { psus, fans, cpus, memory } = hardware
  const components = (title, list) => list.length > 0 && (
    <HardwareGroup title={`${title} · ${list.length}`}>
      {list.map(c => (
        <div key={c.name} className="flex items-center gap-2.5 py-0.5 text-xs">
          <Dot state={c.status} />
          <span className="text-content flex-1 truncate">{c.name}</span>
          <span className={c.status === 'ok' ? 'text-subtle' : 'text-content'}>{c.state}</span>
        </div>
      ))}
    </HardwareGroup>
  )
  const nothing = !psus.length && !fans.length && !cpus.length && !memory.length
  return (
    <Panel
      title="Hardware"
      className={className}
      aside={onOpen && <button onClick={onOpen} className="text-[11px] text-subtle hover:text-content">Over the day →</button>}
    >
      {nothing ? <div className="px-4 py-3 text-xs text-subtle">No hardware is measured.</div> : (
        <>
          {components('Power supplies', psus)}
          {components('Fans', fans)}
          {cpus.length > 0 && (
            <HardwareGroup title={`CPUs · ${cpus.length}`}>
              {cpus.map(c => (
                <div key={c.name} className="flex items-center justify-between gap-3 py-0.5 text-xs">
                  <span className="text-content">{c.name}</span>
                  <Load share={c.load} label={`${Math.round(c.load)}%`} />
                </div>
              ))}
            </HardwareGroup>
          )}
          {memory.length > 0 && (
            <HardwareGroup title="Memory">
              {memory.map(m => (
                <div key={m.name} className="flex items-center justify-between gap-3 py-0.5 text-xs">
                  <span className="text-content truncate">{m.name}</span>
                  <Load share={m.share} label={`${bytes(m.used)} of ${bytes(m.total)}`} />
                </div>
              ))}
            </HardwareGroup>
          )}
        </>
      )}
    </Panel>
  )
}
