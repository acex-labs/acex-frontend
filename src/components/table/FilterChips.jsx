import { X } from 'lucide-react'
import { activeFields, clearedValues, describeValue, emptyValue } from './filterFields'

// One chip for each filter in force, with what it is set to, so nothing that narrows the list is out of sight. The
// cross on a chip empties that filter. Nothing shows while no filter is set.
export default function FilterChips({ fields, values, onChange }) {
  const active = activeFields(fields, values)
  if (active.length === 0) return null

  return (
    <div className="flex items-center gap-1.5 px-6 py-2 border-b border-edge shrink-0 flex-wrap">
      {active.map(field => (
        <span
          key={field.key}
          className="flex items-center gap-1.5 h-6 pl-2.5 pr-1.5 rounded border border-brand/40 bg-brand/10 text-[11px] text-content"
        >
          <span className="text-subtle">{field.label}</span>
          {describeValue(field, values[field.key])}
          <button
            type="button"
            aria-label={`Clear ${field.label}`}
            onClick={() => onChange({ [field.key]: emptyValue(field) })}
            className="text-subtle hover:text-content"
          >
            <X size={10} />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => onChange(clearedValues(fields))}
        className="text-[11px] text-subtle hover:text-content transition-colors px-1"
      >
        Clear filters
      </button>
    </div>
  )
}
