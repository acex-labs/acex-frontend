// The pieces the map's card is made of.
import { useState } from 'react'
import { ChevronDown, ChevronRight, X, ArrowLeft, ArrowRight } from 'lucide-react'
import { STATUSES, SEVERITY } from '../map/siteHealth'

export function Dot({ status }) {
  return (
    <span
      className="inline-block w-2 h-2 rounded-full shrink-0"
      style={status === 'unmeasured'
        ? { border: '1.5px solid var(--status-unmeasured)' }
        : { background: `var(--status-${status})` }}
    />
  )
}

export function Section({ title, aside, children }) {
  return (
    <div className="px-3.5 py-2.5 border-t border-edge">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-subtle">{title}</span>
        {aside != null && <span className="text-[11px] text-subtle tabular-nums">{aside}</span>}
      </div>
      {children}
    </div>
  )
}

// A panel's head: its name, what it is within, a way back to where it was opened from (`back`, named) and a close.
export function PanelHead({ title, subtitle, back, onBack, onClose }) {
  return (
    <div className="px-3.5 pt-3 pb-2.5">
      {back && (
        <button onClick={onBack} className="flex items-center gap-1 text-[11px] text-subtle hover:text-content mb-1.5 transition-colors">
          <ArrowLeft size={11} /> {back}
        </button>
      )}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-heading truncate">{title}</div>
          {subtitle && <div className="text-[11px] text-subtle truncate">{subtitle}</div>}
        </div>
        <button onClick={onClose} className="text-subtle hover:text-content mt-0.5" title="Close (Esc)">
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

// The way to the page of what the panel shows.
export function OpenButton({ onClick, children }) {
  return (
    <div className="px-3.5 py-3 border-t border-edge">
      <button
        onClick={onClick}
        className="w-full flex items-center justify-center gap-1.5 rounded-md bg-brand text-white text-xs font-medium py-2 hover:bg-brand/90 transition-colors"
      >
        {children} <ArrowRight size={13} />
      </button>
    </div>
  )
}

// A state's counts in a row of dots, worst first.
export function StateCounts({ counts }) {
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-xs text-content">
      {Object.keys(STATUSES).filter(s => counts[s]).map(s => (
        <span key={s} className="flex items-center gap-2">
          <Dot status={s} /><span className="tabular-nums">{counts[s]}</span>
          <span className="text-subtle">{STATUSES[s].label.toLowerCase()}</span>
        </span>
      ))}
    </div>
  )
}

// A list of rows, those in trouble first (each item's `status`); the rest when asked for, named by `rest`.
export function TroubledRows({ items, row, rest: restNoun }) {
  const [all, setAll] = useState(false)
  const troubled = items.filter(i => SEVERITY[i.status] >= SEVERITY.silent)
  const rest = items.length - troubled.length
  return (
    <div className="-mx-1.5">
      {(all ? items : troubled).map(row)}
      {rest > 0 && (
        <button
          onClick={() => setAll(!all)}
          className="w-full flex items-center gap-1 px-1.5 py-1 text-[11px] text-subtle hover:text-content transition-colors"
        >
          {all ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
          {all ? 'Only those with something wrong' : troubled.length ? `${rest} more, ${restNoun}` : `All ${items.length}, ${restNoun}`}
        </button>
      )}
    </div>
  )
}

// One row of a list: its state, its name, what is wrong with it while something is, and a figure or two to the right.
export function Row({ status, title, aside, disabled, onClick, children }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-1.5 py-1 rounded text-left enabled:hover:bg-surface-hi transition-colors"
    >
      <Dot status={status} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-content truncate">{title}</span>
        {children && <span className="block text-[11px] text-subtle truncate">{children}</span>}
      </span>
      {aside && <span className="text-[11px] text-subtle tabular-nums whitespace-nowrap">{aside}</span>}
    </button>
  )
}
