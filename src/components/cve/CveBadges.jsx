import { ShieldAlert } from 'lucide-react'
import { APPLICABILITY, ASSESSMENT, SEVERITY, STATUS } from './cve'

const BADGE = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap'

export function ApplicabilityBadge({ applicability, affected }) {
  const meta = APPLICABILITY[applicability] ?? APPLICABILITY.unknown
  return (
    <span className={`${BADGE} ${meta.badge}`} title={meta.hint}>
      {meta.label}
      {applicability === 'affected' && affected != null && <span className="tabular-nums">· {affected}</span>}
    </span>
  )
}

export function SeverityBadge({ severity, score }) {
  if (score == null && !severity) return <span className="text-subtle">—</span>
  return (
    <span className={`${BADGE} ${SEVERITY[severity] ?? SEVERITY.NONE}`}>
      {score != null && <span className="tabular-nums">{score.toFixed(1)}</span>}
      {severity && <span className="font-medium">{severity.toLowerCase()}</span>}
    </span>
  )
}

// The status, with the assessment once acknowledged; resolved when a remediation needs nothing more, and overdue
// when the decision's review date has passed.
export function StateBadge({ state, resolved, overdue }) {
  if (resolved) return <span className={`${BADGE} bg-green-500/10 text-green-400`}>Resolved</span>
  const meta = STATUS[state?.status] ?? STATUS.new
  const assessment = state?.assessment && ASSESSMENT[state.assessment]
  if (overdue) {
    return (
      <span className={`${BADGE} bg-red-500/10 text-red-400`} title={`Review date ${state.review_by} has passed`}>
        Overdue
        {assessment && <span className="font-medium">· {assessment.label}</span>}
      </span>
    )
  }
  return (
    <span className={`${BADGE} ${meta.badge}`} title={assessment?.hint}>
      {meta.label}
      {assessment && <span className="font-medium">· {assessment.label}</span>}
    </span>
  )
}

export function KevBadge({ added }) {
  if (!added) return null
  return (
    <span className={`${BADGE} bg-red-500/15 text-red-400`} title="Listed by CISA as exploited in the wild">
      <ShieldAlert size={11} aria-hidden="true" />
      Exploited
    </span>
  )
}
