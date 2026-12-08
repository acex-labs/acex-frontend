import { parseTime } from '../jobs/jobs'

// Whether a CVE affects the inventory, as the backend works it out, in the order the list shows them.
export const APPLICABILITY = {
  affected: {
    label: 'Affected',
    swatch: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-400',
    hint: 'At least one asset runs a vulnerable version, or model, the CVE names.',
  },
  unknown: {
    label: 'Unknown',
    swatch: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-400',
    hint: 'Cannot be told yet: an asset has not reported its version, or NVD has not analysed the CVE.',
  },
  not_applicable: {
    label: 'Not applicable',
    swatch: 'bg-slate-400',
    badge: 'bg-surface-hi text-subtle',
    hint: 'The CVE concerns a platform in the inventory, but none of the versions or models it runs.',
  },
}

// Where people are with a CVE.
export const STATUS = {
  new: { label: 'New', badge: 'bg-brand/10 text-brand' },
  seen: { label: 'Seen', badge: 'bg-surface-hi text-content' },
  acknowledged: { label: 'Acknowledged', badge: 'bg-green-500/10 text-green-400' },
}

// What was decided when a CVE was acknowledged.
export const ASSESSMENT = {
  remediate: { label: 'Remediate', hint: 'To be fixed. Shown as resolved once nothing is affected any more.' },
  not_applicable: { label: 'Not applicable', hint: 'Matches on paper but does not concern us, e.g. the feature is not used.' },
  risk_accepted: { label: 'Risk accepted', hint: 'A lasting decision to live with it.' },
  exception: { label: 'Exception', hint: 'Knowingly left as it is for a limited time. Needs a review date.' },
}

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
