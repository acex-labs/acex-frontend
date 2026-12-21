import { ShieldAlert } from 'lucide-react'
import { APPLICABILITY, ASSESSMENT, HANDLING, SEVERITY } from './cve'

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

// The handling; resolved when a remediation needs nothing more, expired when the decision's date has passed, and
// updated, with the assessment, when NVD changed the CVE after it was assessed.
export function StateBadge({ handling, state, resolved, expired }) {
  if (resolved) return <span className={`${BADGE} bg-ok/10 text-ok-ink`}>Resolved</span>
  const assessment = state?.assessment && ASSESSMENT[state.assessment]
  if (expired) {
    return (
      <span className={`${BADGE} bg-bad/10 text-bad-ink`} title={`Valid until ${state.valid_until}, which has passed`}>
        Expired
        {assessment && <span className="font-medium">· {assessment.label}</span>}
      </span>
    )
  }
  const meta = HANDLING[handling] ?? HANDLING.untriaged
  return (
    <span className={`${BADGE} ${meta.badge}`} title={meta.hint}>
      {meta.label}
      {handling === 'updated' && assessment && <span className="font-medium">· {assessment.label}</span>}
    </span>
  )
}

export function KevBadge({ added }) {
  if (!added) return null
  return (
    <span className={`${BADGE} bg-bad/15 text-bad-ink`} title="Listed by CISA as exploited in the wild">
      <ShieldAlert size={11} aria-hidden="true" />
      Exploited
    </span>
  )
}
