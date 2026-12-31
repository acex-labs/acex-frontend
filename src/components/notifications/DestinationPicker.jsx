import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { INPUT_CLS } from '../aiAgents/agent'
import { KINDS } from './notifications'

// The destinations chosen, one row each, and a menu to add another. `chosen` maps a destination's id to its value: the
// least severity when `severities` are given, else true. A disabled destination can stay chosen but not be added.
export default function DestinationPicker({ destinations, chosen, onChange, severities, defaultValue = true, disabled, empty }) {
  const byId = new Map(destinations.map(d => [d.id, d]))
  const ids = Object.keys(chosen).map(Number)
  const addable = destinations.filter(d => chosen[d.id] == null)
  const remove = (id) => onChange(Object.fromEntries(Object.entries(chosen).filter(([key]) => Number(key) !== id)))

  if (!destinations.length) {
    return (
      <p className="text-[11px] text-subtle">
        No notification destinations yet. Add one under{' '}
        <Link to="/settings/notifications" className="text-brand hover:underline">Settings › Notifications</Link>.
      </p>
    )
  }
  return (
    <div className="space-y-2">
      {ids.length > 0 ? (
        <ul className="max-h-48 overflow-auto rounded border border-edge divide-y divide-edge/60">
          {ids.map(id => {
            const d = byId.get(id)
            const kind = KINDS[d?.kind]
            return (
              <li key={id} className="flex items-center gap-2 px-3 py-1.5 text-xs">
                {kind && <kind.icon size={12} className="text-subtle shrink-0" />}
                <span className="truncate flex-1 text-content">{d?.name ?? `destination ${id}`}</span>
                {d && !d.enabled && <span className="text-[10px] text-warn-ink" title="A disabled destination is sent nothing">disabled</span>}
                {severities && (
                  <select
                    value={chosen[id]}
                    disabled={disabled}
                    onChange={e => onChange({ ...chosen, [id]: e.target.value })}
                    className={`${INPUT_CLS} w-44`}
                  >
                    {severities.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                )}
                {!disabled && (
                  <button onClick={() => remove(id)} title="Stop sending here" className="p-0.5 rounded text-subtle hover:text-bad-ink transition-colors">
                    <X size={12} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-[11px] text-subtle">{empty}</p>
      )}
      {!disabled && addable.length > 0 && (
        <select
          value=""
          onChange={e => onChange({ ...chosen, [Number(e.target.value)]: defaultValue })}
          className={`${INPUT_CLS} w-64`}
        >
          <option value="" disabled>Add destination…</option>
          {addable.map(d => (
            <option key={d.id} value={d.id} disabled={!d.enabled}>{d.name}{d.enabled ? '' : ' (disabled)'}</option>
          ))}
        </select>
      )}
    </div>
  )
}
