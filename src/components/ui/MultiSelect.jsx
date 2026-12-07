import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { optionOf } from '../table/filterFields'

// Several values from a list. The picked ones are chips in the box; the box opens a list that narrows as you type.
// Up and down move in the list, Enter picks or drops the highlighted one, Escape closes it, and Backspace in an empty
// box drops the last chip. `options` are strings or `{ value, label }`; `value` is the list of picked values.
export default function MultiSelect({ id, value = [], onChange, options = [], placeholder = 'Any' }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const root = useRef(null)
  const input = useRef(null)
  const listId = useId()

  // A value the list does not have (from a shared address, say) is still shown, so it can be seen and dropped.
  const all = useMemo(() => {
    const known = options.map(optionOf)
    const seen = new Set(known.map(o => o.value))
    return [...known, ...value.filter(v => !seen.has(v)).map(v => ({ value: v, label: v }))]
  }, [options, value])
  const needle = text.trim().toLowerCase()
  const shown = all.filter(o => o.label.toLowerCase().includes(needle))
  const current = Math.min(active, shown.length - 1)
  const labelOf = (v) => all.find(o => o.value === v)?.label ?? v

  useEffect(() => {
    if (!open) return
    const away = (event) => { if (!root.current?.contains(event.target)) { setOpen(false); setText('') } }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [open])

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, current, listId])

  const toggle = (v) => onChange(value.includes(v) ? value.filter(x => x !== v) : [...value, v])
  const close = () => { setOpen(false); setText('') }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (open) setActive(Math.min(current + 1, shown.length - 1)); else setOpen(true)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(current - 1, 0))
    } else if (event.key === 'Enter' && open) {
      event.preventDefault() // not the panel's Apply
      if (shown[current]) toggle(shown[current].value)
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation()
      close()
    } else if (event.key === 'Tab') {
      close()
    } else if (event.key === 'Backspace' && !text && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div ref={root} className="relative">
      <div
        onClick={() => { setOpen(true); input.current?.focus() }}
        className={[
          'flex flex-wrap items-center gap-1 min-h-8 px-1.5 py-1 rounded border bg-surface-hi cursor-text transition-colors',
          open || value.length > 0 ? 'border-brand/50' : 'border-edge',
        ].join(' ')}
      >
        {value.map(v => (
          <span key={v} className="flex items-center gap-1 h-5 pl-2 pr-1 rounded bg-brand/10 text-brand text-[11px]">
            {labelOf(v)}
            <button
              type="button"
              aria-label={`Remove ${labelOf(v)}`}
              onClick={(event) => { event.stopPropagation(); toggle(v) }}
              className="hover:text-content"
            >
              <X size={10} />
            </button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[current] ? `${listId}-${current}` : undefined}
          value={text}
          onChange={(event) => { setText(event.target.value); setActive(0); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={value.length > 0 ? '' : placeholder}
          className="flex-1 min-w-[6rem] h-5 px-1 bg-transparent text-xs text-content placeholder:text-subtle focus:outline-none"
        />
        <ChevronDown size={12} className="ml-auto mr-1 text-subtle shrink-0" />
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          className="absolute z-30 left-0 right-0 mt-1 max-h-60 overflow-auto rounded border border-edge bg-surface-hi py-1 shadow-lg"
        >
          {shown.map((o, i) => {
            const picked = value.includes(o.value)
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={picked}
                onMouseDown={(event) => event.preventDefault()} // keep the focus in the box
                onClick={() => toggle(o.value)}
                onMouseEnter={() => setActive(i)}
                className={[
                  'flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer',
                  i === current ? 'bg-surface' : '',
                  picked ? 'text-brand' : 'text-content',
                ].join(' ')}
              >
                <Check size={11} className={picked ? '' : 'invisible'} />
                {o.label}
              </li>
            )
          })}
          {shown.length === 0 && (
            <li className="px-3 py-1.5 text-xs text-subtle">{all.length > 0 ? 'No match' : 'Nothing to choose from'}</li>
          )}
        </ul>
      )}
    </div>
  )
}
