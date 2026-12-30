import { Age } from '../config/ConfigSync'
import { DELIVERY_STATES, KINDS } from './notifications'

function StateBadge({ state }) {
  const s = DELIVERY_STATES[state] ?? { label: state, cls: 'bg-surface-hi text-subtle' }
  return <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${s.cls}`}>{s.label}</span>
}

// What a delivery is about, for a list of one destination's: a test, or a source with its id.
function sourceText(delivery) {
  if (delivery.source_kind === 'test') return 'Test message'
  if (delivery.source_kind === 'ai_run') return `AI agent task ${delivery.source_id}`
  return `${delivery.source_kind}${delivery.source_id != null ? ` ${delivery.source_id}` : ''}`
}

// Deliveries, each with its destination or its source, how it went and why it failed. `show` is 'destination' for
// the deliveries of one source, 'source' for those of one destination.
export default function DeliveryList({ deliveries, show = 'destination', empty }) {
  if (!deliveries.length) return empty ? <p className="text-[11px] text-subtle">{empty}</p> : null
  return (
    <ul className="divide-y divide-edge/60 rounded border border-edge">
      {deliveries.map(delivery => {
        const Icon = KINDS[delivery.destination_kind]?.icon
        return (
          <li key={delivery.id} className="px-3 py-1.5 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <StateBadge state={delivery.state} />
              {show === 'destination' ? (
                <span className="flex items-center gap-1 min-w-0 text-content">
                  {Icon && <Icon size={11} className="text-subtle shrink-0" />}
                  <span className="truncate">{delivery.destination_name}</span>
                  {delivery.destination_id == null && <span className="text-subtle">(deleted)</span>}
                </span>
              ) : (
                <span className="truncate text-content">{sourceText(delivery)}</span>
              )}
              <span className="ml-auto shrink-0 text-subtle tabular-nums">
                {delivery.attempts > 1 && `${delivery.attempts} tries · `}
                <Age iso={delivery.sent_at ?? delivery.created_at} />
              </span>
            </div>
            {delivery.error && (
              <p className={`mt-0.5 break-words ${delivery.state === 'failed' ? 'text-bad-ink' : 'text-warn-ink'}`}>
                {delivery.error}{delivery.state === 'queued' && ' Trying again.'}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
