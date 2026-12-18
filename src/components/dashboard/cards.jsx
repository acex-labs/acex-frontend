// The cards of a row of readouts, on the dashboard and on a site's page: a title, a figure with what it is of, and a
// line below it (a trend, how long it has been clean, or a share of parts).
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import SegmentedBar from '../compliance/SegmentedBar'
import { pct } from './networkHealth'
import Sparkline from './Sparkline'

const shell = 'bg-surface border rounded-md px-3.5 pt-3 pb-2.5 text-left flex flex-col gap-2 min-w-0 transition-colors'

export function Title({ dot, children }) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-subtle truncate">
      {dot && <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dot }} />}
      {children}
    </div>
  )
}

export function Figure({ value, detail }) {
  return (
    <div className="flex items-baseline gap-2 min-w-0">
      <span className="text-xl font-semibold text-content tabular-nums">
        {value ?? <span className="animate-pulse text-subtle">—</span>}
      </span>
      <span className="text-[11px] text-subtle truncate">{detail}</span>
    </div>
  )
}

// A card that is a way somewhere: the same frame as the others.
export function LinkCard({ to, children }) {
  return <Link to={to} className={`${shell} border-edge hover:border-brand/40`}>{children}</Link>
}

// A count now, in one of three states: raised, in its state's colour, telling where and how the day went; clean,
// with a green dot, telling what it is of and how long it has been clean; or not measured, grey. Pressing it picks
// the sites it is about on the map's card, pressing again lets go.
export function StatusCard({ title, value, measured, detail, hint, status, points, clean, footer, dot: given, picked, onPick }) {
  const raised = value > 0 && (status === 'bad' || status === 'warn')
  const dot = given !== undefined ? given : !measured || value == null ? null : raised ? `var(--status-${status})` : 'var(--status-ok)'
  return (
    <button
      onClick={onPick}
      disabled={!onPick}
      aria-pressed={picked}
      title={hint ?? undefined}
      className={`${shell} ${picked ? 'border-brand' : 'border-edge enabled:hover:border-brand/40'}`}
    >
      <Title dot={dot}>{title}</Title>
      <Figure value={measured ? value : '—'} detail={measured ? detail : 'not measured'} />
      <div className="h-[22px] flex items-end">
        {footer ?? (raised && points ? (
          <div className="w-full"><Sparkline points={points} colour={dot} height={22} format={v => Math.round(v)} /></div>
        ) : measured && value === 0 && clean ? (
          <span className="flex items-center gap-1 text-[11px] text-subtle"><Check size={11} className="text-ok-ink" />{clean}</span>
        ) : null)}
      </div>
    </button>
  )
}

// A compliance KPI: its share, what it is of, and what it is made of in a thin bar.
export function ComplianceCard({ title, to, summary, parts, of, loading }) {
  const share = summary?.compliance_percentage
  return (
    <LinkCard to={to}>
      <Title>{title}</Title>
      <Figure value={loading ? null : pct(share)} detail={share == null ? (loading ? '' : 'not measured') : of} />
      <div className="h-[22px] flex items-end pb-1">
        <div className="w-full">{!loading && <SegmentedBar parts={parts} label={title} legend={false} />}</div>
      </div>
    </LinkCard>
  )
}

// Whether every node of the inventory reports: the nodes that do not are a blind spot, told in grey, the colour of
// what is not heard from.
export function Coverage({ missing }) {
  if (missing == null) return null
  if (missing <= 0) {
    return <span className="flex items-center gap-1 text-[11px] text-subtle"><Check size={11} className="text-ok-ink" />All reporting</span>
  }
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-subtle">
      <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: 'var(--status-silent)' }} />
      <span className="text-content tabular-nums">{missing}</span> not reporting
    </span>
  )
}

