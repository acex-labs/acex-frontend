// A site's live readouts, for its owner: its state now in a row of cards, its nodes with what is wrong with each, its
// reachability over the day and the latest changes of its nodes' configuration.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { SEVERITY } from '../map/siteHealth'
import { configurationParts, softwareParts } from '../compliance/compliance'
import { fetchConfigChanges } from '../../api/config'
import { timeAgo } from '../cve/cve'
import { STATUS_CARDS, cardCount, cardTrend, cleanFor, many, since, toldNode } from '../dashboard/networkHealth'
import { StatusCard, ComplianceCard, Coverage } from '../dashboard/cards'
import Sparkline from '../dashboard/Sparkline'
import ChangePreview, { ChangeSource } from './ChangePreview'

function Dot({ status }) {
  return (
    <span
      className="inline-block w-2 h-2 rounded-full shrink-0"
      style={status === 'unmeasured'
        ? { border: '1.5px solid var(--status-unmeasured)' }
        : { background: `var(--status-${status})` }}
    />
  )
}

// A panel with its title; what is in it scrolls within it when the panel is given less height than it needs.
export function Panel({ title, aside, children, className = '' }) {
  return (
    <div className={`bg-surface border border-edge rounded-md overflow-hidden flex flex-col ${className}`}>
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between gap-3 shrink-0">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">{title}</h3>
        {aside}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </div>
  )
}

// The site's state in cards: its nodes reporting, its flags, each against what is monitored, and its compliance.
// Pressing a status card keeps the node table to the nodes it is about (`picked`).
export function SiteCards({ state, measured, inventoryNodes, flags, collected, trends, compliance, picked, onPick }) {
  const reporting = state?.reporting ?? 0
  const missing = measured && inventoryNodes != null ? inventoryNodes - reporting : null
  const toggle = key => () => onPick(picked === key ? null : key)
  const configuration = compliance.data?.summary?.configuration
  const software = compliance.data?.summary?.software
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
      {measured && (
        <StatusCard
          title="Reporting"
          value={reporting}
          measured
          detail={inventoryNodes != null ? `of ${many(inventoryNodes)} nodes` : 'nodes'}
          footer={<Coverage missing={missing} />}
          dot={missing == null ? null : missing > 0 ? 'var(--status-silent)' : 'var(--status-ok)'}
          picked={picked === 'coverage'}
          onPick={toggle('coverage')}
        />
      )}
      {measured && STATUS_CARDS.filter(c => c.metrics.some(m => flags.includes(m))).map(card => {
        const n = Math.round(cardCount(card, state))
        const counted = card.among && collected.has(card.among.metric)
        const of = counted ? state?.counts[card.among.metric] ?? 0 : reporting
        const points = cardTrend(card, trends)
        return (
          <StatusCard
            key={card.key}
            title={card.title}
            value={n}
            measured={reporting > 0}
            detail={counted || card.key === 'down' ? `of ${many(of)}` : `on ${many(reporting)} nodes`}
            hint={`${n} of ${many(of)} ${counted ? card.among.noun : 'nodes'}`}
            status={card.status}
            points={points}
            clean={cleanFor(points)}
            picked={picked === card.key}
            onPick={toggle(card.key)}
          />
        )
      })}
      <ComplianceCard
        title="Configuration"
        to="?tab=compliance"
        summary={configuration}
        parts={configurationParts(configuration ?? {})}
        of={configuration ? `${configuration.compliant_count} of ${configuration.total_desired}` : ''}
        loading={compliance.isLoading}
      />
      <ComplianceCard
        title="Software"
        to="?tab=compliance"
        summary={software}
        parts={softwareParts(software)}
        of={software ? `${software.golden_count + software.accepted_count} of ${software.golden_count + software.accepted_count + software.not_allowed_count}` : ''}
        loading={compliance.isLoading}
      />
    </div>
  )
}

const COLUMNS = ['', 'Node', 'Role', 'What is wrong', 'Latency', 'CPU', 'Uptime']

// The site's nodes, worst first, with what is wrong with each and how it is now; a node is its node_id, which its page
// is found by. With a card picked, only the nodes it is about.
export function SiteNodes({ siteName, nodes, loading, picked, onClearPick, className }) {
  const navigate = useNavigate()
  const card = STATUS_CARDS.find(c => c.key === picked)
  const shown = picked === 'coverage'
    ? nodes.filter(n => !n.reporting)
    : card ? nodes.filter(n => cardCount(card, n) > 0) : nodes
  const label = picked === 'coverage' ? 'not reporting' : card?.noun
  return (
    <Panel
      className={className}
      title={`Nodes${label ? ` · ${label}` : ''}`}
      aside={
        <span className="flex items-center gap-3 text-[11px]">
          {label && <button onClick={onClearPick} className="text-subtle hover:text-content">Show all {nodes.length}</button>}
          <Link to={`/network/nodes?site=${encodeURIComponent(siteName)}`} className="flex items-center gap-1 text-subtle hover:text-content">
            Node list <ArrowRight size={11} />
          </Link>
        </span>
      }
    >
      {loading ? <div className="px-4 py-3 text-xs text-subtle animate-pulse">Loading…</div>
        : shown.length === 0 ? <div className="px-4 py-3 text-xs text-subtle">{label ? `No node with ${label}.` : 'No nodes at this site.'}</div>
          : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-edge sticky top-0 bg-surface">
                  {COLUMNS.map((h, i) => (
                    <th key={h || i} className={`text-[10px] font-semibold uppercase tracking-wider text-subtle py-2 px-3 ${i >= 4 ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map(n => (
                  <tr
                    key={n.id ?? n.name}
                    onClick={n.id != null ? () => navigate(`/network/nodes/${n.id}`) : undefined}
                    className={`border-b border-edge/50 last:border-0 ${n.id != null ? 'cursor-pointer hover:bg-surface-hi' : ''} transition-colors`}
                  >
                    <td className="py-2 pl-3 pr-1 w-5"><Dot status={n.status} /></td>
                    <td className="py-2 px-3 text-content font-medium whitespace-nowrap">{n.name}</td>
                    <td className="py-2 px-3 text-subtle">{n.role ?? '—'}</td>
                    <td className="py-2 px-3 text-content">{SEVERITY[n.status] >= SEVERITY.silent ? toldNode(n) : <span className="text-subtle">—</span>}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-subtle">{n.latency != null ? `${n.latency.toFixed(1)} ms` : '—'}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-subtle">{n.cpu != null ? `${Math.round(n.cpu)}%` : '—'}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-subtle whitespace-nowrap">{n.uptime != null ? since(n.uptime) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
    </Panel>
  )
}

const last = points => points?.findLast(p => p.v != null)?.v

// The site's latency and loss over the last day, with what they are now.
export function SiteReachability({ latency, loss }) {
  if (!latency && !loss) return null
  const rows = [
    ['Latency', latency, v => `${v.toFixed(1)} ms`, 'var(--subtle)'],
    ['Ping loss', loss, v => `${v.toFixed(1)}%`, last(loss) > 0 ? 'var(--status-bad)' : 'var(--subtle)'],
  ].filter(([, points]) => points)
  return (
    <Panel title="Reachability, 24 h" className="shrink-0">
      <div className="px-4 py-3 grid grid-cols-2 gap-4">
        {rows.map(([title, points, format, colour]) => (
          <div key={title} className="min-w-0">
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-[11px] text-subtle">{title}</span>
              <span className="text-xs text-content tabular-nums">{last(points) != null ? format(last(points)) : '—'}</span>
            </div>
            <Sparkline points={points} colour={colour} height={30} format={format} />
          </div>
        ))}
      </div>
    </Panel>
  )
}

// The latest changes of the site's nodes' configuration. Pressing one shows the change over the page, compared with the
// revision before it, and from there the way on to it in the node's history.
export function RecentChanges({ siteName, count = 25, className }) {
  const [open, setOpen] = useState(null)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['config-changes', siteName],
    queryFn: () => fetchConfigChanges({ site: siteName, limit: 100 }),
    staleTime: 60_000,
  })
  const changes = (data ?? []).filter(c => c.site === siteName).slice(0, count)
  const shadow = changes.filter(c => c.source === 'shadow').length
  return (
    <Panel
      className={className}
      title="Recent changes"
      aside={shadow > 0 && <span className="text-[11px] text-warn-ink">{shadow} out of band</span>}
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
                    <span className="text-xs text-content font-medium w-28 shrink-0 truncate">{c.hostname ?? `node ${c.node_instance_id}`}</span>
                    <span className="text-xs text-subtle min-w-0 truncate"><ChangeSource change={c} /></span>
                  </button>
                ))}
              </div>
            )}
      {open && <ChangePreview change={open} onClose={() => setOpen(null)} />}
    </Panel>
  )
}
