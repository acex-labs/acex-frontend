import { useState } from 'react'

const time = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

// A small line of `points` ({ t, v }; v null where nothing arrived, drawn as a gap) over a wash of its colour,
// stretched to its box. Hovering it tells the point under the pointer, as `format(v)` at its time.
export default function Sparkline({ points, colour = 'var(--subtle)', height = 28, format = v => v, floor = 1 }) {
  const [at, setAt] = useState(null)
  const values = points.map(p => p.v).filter(v => v != null)
  if (values.length === 0) return <div style={{ height }} className="flex items-end text-[10px] text-subtle">No data</div>

  // Headroom above the highest point, so that a level line is a line, not a block.
  const top = Math.max(Math.max(...values) * 1.3, floor)
  const x = i => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100)
  const y = v => height - 2 - (v / top) * (height - 4)
  // Runs of points with values; a gap between them where nothing arrived.
  const runs = points.reduce((all, p, i) => {
    if (p.v == null) all.push([])
    else all[all.length - 1].push([x(i), y(p.v)])
    return all
  }, [[]]).filter(run => run.length)
  const line = runs.map(run => `M${run.map(([px, py]) => `${px},${py}`).join('L')}`).join('')
  const area = runs.map(run => `M${run[0][0]},${height}L${run.map(([px, py]) => `${px},${py}`).join('L')}L${run[run.length - 1][0]},${height}Z`).join('')

  const hovered = at == null ? null : points[at]
  const pick = e => {
    const box = e.currentTarget.getBoundingClientRect()
    setAt(Math.round(((e.clientX - box.left) / box.width) * (points.length - 1)))
  }

  return (
    <div className="relative" style={{ height }} onPointerMove={pick} onPointerLeave={() => setAt(null)}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
        <path d={area} fill={colour} fillOpacity={0.1} />
        <path d={line} fill="none" stroke={colour} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {hovered && (
        <>
          <div className="absolute top-0 bottom-0 w-px bg-edge pointer-events-none" style={{ left: `${x(at)}%` }} />
          {hovered.v != null && (
            <div
              className="absolute w-2 h-2 rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2 ring-2 ring-surface"
              style={{ left: `${x(at)}%`, top: y(hovered.v), background: colour }}
            />
          )}
          <div
            className="absolute bottom-full mb-1 px-1.5 py-0.5 rounded bg-surface-hi border border-edge text-[10px] text-content whitespace-nowrap pointer-events-none z-10 tabular-nums"
            style={{ left: `${x(at)}%`, transform: `translateX(${x(at) > 70 ? '-100%' : x(at) < 30 ? '0' : '-50%'})` }}
          >
            <span className="text-subtle">{time(hovered.t)}</span> · {hovered.v == null ? 'no data' : format(hovered.v)}
          </div>
        </>
      )}
    </div>
  )
}
