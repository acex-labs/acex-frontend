import { Age } from '../config/ConfigSync'
import { formatAge } from '../config/time'
import { hasAudit, lastChange } from './audit'
import { formatDateTime } from '../../time/time'

function Row({ label, labelClass, children }) {
  if (!children) return null
  return (
    <div className="flex gap-4 py-2 border-b border-edge last:border-0">
      <dt className={`${labelClass} shrink-0 text-[11px] text-subtle`}>{label}</dt>
      <dd className="text-xs text-content break-all">{children}</dd>
    </div>
  )
}

// Who created the object and who last changed it, with when. The rows go inside the `<dl>` of a card, so they look
// like its other fields (`labelClass` is the width of the page's labels). A row without a value is left out, and
// nothing is shown for an object that has none of them.
//
// A node's time of change moves when it is saved with nothing changed, but the name of who changed it does not, so
// its name is labelled "Last edited by", which says what is true of both.
export function AuditFields({ item, labelClass = 'w-32', updatedByLabel = 'Updated by' }) {
  if (!hasAudit(item)) return null
  const changed = lastChange(item)
  return (
    <>
      <Row label="Created" labelClass={labelClass}>{item.created_at && <Age iso={item.created_at} />}</Row>
      <Row label="Created by" labelClass={labelClass}>{item.created_by}</Row>
      <Row label="Updated" labelClass={labelClass}>{changed && <Age iso={changed.at} />}</Row>
      <Row label={updatedByLabel} labelClass={labelClass}>{item.updated_by}</Row>
    </>
  )
}

// One line for a panel that has no room for rows: "Created 3 days ago by alice · Updated 1 hour ago by bob".
export function AuditSummary({ item, className = '' }) {
  const changed = lastChange(item)
  const parts = [
    (item?.created_at || item?.created_by) && { label: 'Created', at: item.created_at, by: item.created_by },
    changed && { label: 'Updated', ...changed },
  ].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <div className={`text-[11px] text-subtle ${className}`}>
      {parts.map((part, i) => (
        <span key={part.label}>
          {i > 0 && ' · '}
          {part.label}
          {part.at && <> <Age iso={part.at} /></>}
          {part.by && ` by ${part.by}`}
        </span>
      ))}
    </div>
  )
}

// The age of the last change in a list, with the exact time and the name on hover. For the `render` of a column:
// `{ key: 'updated', label: 'Updated', render: (_, row) => <LastChanged item={row} /> }`. It is not sortable, as the
// backend does not order by it. A node's time moves on a save that changed nothing, which its name does not, so the
// Nodes list passes `byLabel` to say the name is of the last edit, as the node page does.
export function LastChanged({ item, byLabel = 'by' }) {
  const changed = lastChange(item)
  if (!changed) return '—'
  const title = `${formatDateTime(changed.at)}${changed.by ? ` ${byLabel} ${changed.by}` : ''}`
  return <span title={title}>{formatAge(changed.at)}</span>
}
