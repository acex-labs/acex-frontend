import { useEffect, useId, useState } from 'react'
import MultiSelect from '../ui/MultiSelect'
import { clearedValues, optionOf, valueOf } from './filterFields'

const INPUT = 'w-full h-8 px-2.5 text-xs rounded border bg-surface-hi text-content placeholder:text-subtle focus:outline-none'

// Fields in the order given, a heading each time the section changes.
function inSections(fields) {
  const sections = []
  for (const field of fields) {
    const last = sections[sections.length - 1]
    if (last && last.name === field.section) last.fields.push(field)
    else sections.push({ name: field.section, fields: [field] })
  }
  return sections
}

const draftOf = (fields, values) => Object.fromEntries(fields.map(f => [f.key, valueOf(f, values)]))

// A form with a field for each filter of a list (see filterFields.js). Nothing is applied while you edit: Apply hands
// the values to `onApply`, Reset empties every field but the quick search and applies that. `values` are the filters
// in force, and the form follows them when they change under it. `applyLabel` and `className` are for a panel that is
// not a whole tab of its own.
export default function FilterPanel({ fields, values, onApply, applyLabel = 'Apply', className = 'flex-1 overflow-auto px-6 py-5' }) {
  const prefix = useId()
  const source = JSON.stringify(draftOf(fields, values))
  const [draft, setDraft] = useState(() => draftOf(fields, values))

  // The address changed (back, forward, a chip removed): show what is in force.
  useEffect(() => { setDraft(JSON.parse(source)) }, [source])

  const set = (key, value) => setDraft(prev => ({ ...prev, [key]: value }))
  const reset = () => {
    const cleared = clearedValues(fields)
    setDraft(prev => ({ ...prev, ...cleared }))
    onApply(cleared)
  }

  return (
    <form
      onSubmit={(event) => { event.preventDefault(); onApply(draft) }}
      className={className}
    >
      <div className="grid grid-cols-[9rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 max-w-3xl">
        {inSections(fields).map(({ name, fields: group }) => (
          <div key={name ?? ''} className="contents">
            {name && <h3 className="col-start-2 pt-3 text-xs font-semibold text-heading">{name}</h3>}
            {group.map(field => {
              const id = `${prefix}-${field.key}`
              return (
                <div key={field.key} className="contents">
                  <label htmlFor={id} className="pt-2 text-right text-[11px] text-subtle">{field.label}</label>
                  <div className="min-w-0">
                    {field.type === 'multiselect' ? (
                      <MultiSelect
                        id={id}
                        value={draft[field.key]}
                        onChange={(next) => set(field.key, next)}
                        options={field.options}
                      />
                    ) : field.type === 'select' ? (
                      <select
                        id={id}
                        value={draft[field.key]}
                        onChange={(event) => set(field.key, event.target.value)}
                        className={`${INPUT} ${draft[field.key] ? 'border-brand/50' : 'border-edge focus:border-brand'}`}
                      >
                        <option value="">Any</option>
                        {field.options.map(optionOf).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : (
                      <input
                        id={id}
                        type="text"
                        value={draft[field.key]}
                        onChange={(event) => set(field.key, event.target.value)}
                        className={`${INPUT} ${draft[field.key] ? 'border-brand/50' : 'border-edge focus:border-brand'}`}
                      />
                    )}
                    {field.hint && <p className="mt-1 text-[10px] text-subtle">{field.hint}</p>}
                  </div>
                </div>
              )
            })}
          </div>
        ))}

        <div className="col-start-2 flex items-center gap-2 pt-3">
          <button
            type="submit"
            className="px-4 py-1.5 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 transition-colors"
          >
            {applyLabel}
          </button>
          <button
            type="button"
            onClick={reset}
            className="px-4 py-1.5 rounded text-xs font-semibold border border-edge text-subtle hover:text-content transition-colors"
          >
            Reset
          </button>
        </div>
      </div>
    </form>
  )
}
