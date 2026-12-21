import { parseTime } from '../jobs/jobs'

// Whether a CVE affects the inventory, as the backend works it out, in the order the list shows them.
export const APPLICABILITY = {
  affected: {
    label: 'Affected',
    swatch: 'bg-bad',
    badge: 'bg-bad/10 text-bad-ink',
    hint: 'At least one asset runs a vulnerable version, or model, the CVE names.',
  },
  unknown: {
    label: 'Unknown',
    swatch: 'bg-warn',
    badge: 'bg-warn/10 text-warn-ink',
    hint: 'Cannot be told yet: an asset has not reported its version, or NVD has not analysed the CVE.',
  },
  not_applicable: {
    label: 'Not applicable',
    swatch: 'bg-slate-400',
    badge: 'bg-surface-hi text-subtle',
    hint: 'The CVE concerns a platform in the inventory, but none of the versions or models it runs.',
  },
}

// What can be decided about a CVE; each says what its rationale explains.
export const ASSESSMENT = {
  remediate: {
    label: 'Remediate',
    hint: 'To be fixed. Shown as resolved once nothing is affected any more.',
    rationale: 'Planned action',
  },
  not_applicable: {
    label: 'Not applicable',
    hint: 'Affected on paper but not of concern, e.g. the feature is off or the device is shielded.',
    rationale: 'Why it does not concern us',
  },
  exception: {
    label: 'Exception',
    hint: 'No action needed until a date. Needs the permission to grant exceptions.',
    rationale: 'Why no action is needed',
  },
}

// Where a CVE is in its handling. Every CVE has exactly one: untriaged, updated since it was assessed, or its
// assessment. Untriaged and updated are what is to be triaged.
export const HANDLING = {
  untriaged: { label: 'Untriaged', badge: 'bg-brand/10 text-brand', hint: 'Nothing decided yet.' },
  updated: {
    label: 'Updated',
    badge: 'bg-warn/10 text-warn-ink',
    hint: 'NVD changed the CVE after it was assessed. Look at the assessment again and save it.',
  },
  remediate: { label: 'Remediate', badge: 'bg-ok/10 text-ok-ink', hint: ASSESSMENT.remediate.hint },
  not_applicable: { label: 'Not applicable', badge: 'bg-surface-hi text-content', hint: ASSESSMENT.not_applicable.hint },
  exception: { label: 'Exception', badge: 'bg-surface-hi text-content', hint: ASSESSMENT.exception.hint },
}

// The handling values that are to be triaged.
export const TO_TRIAGE = ['untriaged', 'updated']

export const SEVERITY = {
  CRITICAL: 'bg-red-500/15 text-red-400',
  HIGH: 'bg-orange-500/15 text-orange-400',
  MEDIUM: 'bg-amber-500/15 text-amber-400',
  LOW: 'bg-sky-500/15 text-sky-400',
  NONE: 'bg-surface-hi text-subtle',
}

// "just now", "5 min ago", "3 h ago", "2 days ago".
export function timeAgo(value) {
  if (!value) return 'never'
  const minutes = Math.round((Date.now() - parseTime(value).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h ago`
  return `${Math.round(minutes / 1440)} days ago`
}

// A date from the backend (a day, or a moment) as the day, in local form.
export function formatDay(value) {
  if (!value) return '—'
  return (value.length === 10 ? new Date(`${value}T00:00:00`) : parseTime(value)).toLocaleDateString()
}
