import { useState } from 'react'
import { unparsedRows } from './unparsed'

// A line the driver recognised but could not read says why under it; the pattern and field behind that
// stay folded away for whoever is chasing the driver.
function Notes({ reasons }) {
  const [open, setOpen] = useState(false)
  const detailed = reasons.some(n => n.detail)
  return (
    <div className="pl-4 text-subtle whitespace-normal">
      <span className="text-amber-300/70">Recognised, but not read: </span>
      {reasons.map(n => n.summary).join('; ')}
      {detailed && (
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="ml-2 underline decoration-dotted hover:text-amber-300"
        >
          {open ? 'Hide details' : 'Details'}
        </button>
      )}
      {open && reasons.filter(n => n.detail).map((n, i) => (
        <div key={i} className="pl-4 text-subtle/70">{n.detail}</div>
      ))}
    </div>
  )
}

export default function UnparsedLines({ unmatched }) {
  return (
    <div className="font-mono text-[11px] leading-5 overflow-x-auto">
      {unparsedRows(unmatched).map((row, i) => (
        <div key={i}>
          <div className={['whitespace-pre', row.context ? 'text-subtle/50' : 'text-amber-300'].join(' ')}>
            {row.text || ' '}
          </div>
          {row.reasons?.length > 0 && <Notes reasons={row.reasons} />}
        </div>
      ))}
    </div>
  )
}
