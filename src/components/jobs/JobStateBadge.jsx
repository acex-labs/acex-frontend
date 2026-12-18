const STYLES = {
  scheduled: 'bg-warn/10 text-warn-ink',
  queued:    'bg-surface-hi text-subtle',
  running:   'bg-brand/10 text-brand',
  paused:    'bg-warn/10 text-warn-ink',
  succeeded: 'bg-ok/10 text-ok-ink',
  failed:    'bg-bad/10 text-bad-ink',
  cancelled: 'bg-surface-hi text-content',
}

export default function JobStateBadge({ state }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${STYLES[state] ?? 'bg-surface-hi text-subtle'}`}
    >
      {state}
    </span>
  )
}
