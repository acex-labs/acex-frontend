import { useEffect, useId, useState } from 'react'

// A text box that suggests values from `options` as you type, ignoring case. Anything else may be typed too. Up and
// down move in the list, Enter takes the highlighted value, and Escape closes the list.
export default function SuggestInput({ value, onChange, options = [], className, ...props }) {
  const [open, setOpen] = useState(false)
  // None is highlighted until the arrows are used, so Enter and leaving the box keep what was typed.
  const [active, setActive] = useState(-1)
  const listId = useId()

  const needle = value.trim().toLowerCase()
  const shown = options.filter(o => o.toLowerCase().includes(needle) && o !== value)

  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, listId])

  const type = next => { onChange(next); setActive(-1); setOpen(true) }
  const take = option => { onChange(option); setActive(-1); setOpen(false) }

  const onKeyDown = event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive(Math.min(active + 1, shown.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(active - 1, 0))
    } else if (event.key === 'Enter' && open && shown[active]) {
      event.preventDefault()
      take(shown[active])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <input
        {...props}
        type="text"
        role="combobox"
        aria-expanded={open && shown.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={event => type(event.target.value)}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={className}
      />
      {open && shown.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-auto rounded border border-edge bg-surface-hi py-1 shadow-lg"
        >
          {shown.map((option, i) => (
            <li
              key={option}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={event => event.preventDefault()} // keep the focus in the box
              onClick={() => take(option)}
              onMouseEnter={() => setActive(i)}
              className={`px-3 py-1.5 text-xs text-content cursor-pointer ${i === active ? 'bg-surface' : ''}`}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
