// Two snapshots of a node's configuration side by side as one diff: what was added and removed, and around each change a
// few unchanged lines, the rest folded away until asked for.
import { useState } from 'react'

const CONTEXT_LINES = 3

function buildHunks(lines) {
  // Mark which equal lines are within CONTEXT_LINES of a change
  const changed = new Set()
  lines.forEach((l, i) => { if (l.type !== 'equal') changed.add(i) })

  const visible = new Set()
  changed.forEach(i => {
    for (let j = Math.max(0, i - CONTEXT_LINES); j <= Math.min(lines.length - 1, i + CONTEXT_LINES); j++)
      visible.add(j)
  })

  // Group into segments: visible lines and collapsed equal groups
  const segments = []
  let i = 0
  while (i < lines.length) {
    if (visible.has(i) || changed.has(i)) {
      segments.push({ type: 'line', line: lines[i], index: i })
      i++
    } else {
      // Start of a collapsed group
      const start = i
      while (i < lines.length && !visible.has(i)) i++
      segments.push({ type: 'collapsed', from: start, to: i - 1, count: i - start })
    }
  }
  return segments
}

export default function DiffViewer({ diff, isLoading }) {
  const [expanded, setExpanded] = useState(new Set())

  if (isLoading) return <div className="p-6 text-xs text-subtle animate-pulse">Loading…</div>
  if (!diff) return <div className="p-6 text-xs text-subtle">Select two snapshots to compare.</div>

  const lines = diff.diff ?? []
  const adds    = lines.filter(l => l.type === 'add').length
  const removes = lines.filter(l => l.type === 'remove').length
  const equals  = lines.filter(l => l.type === 'equal').length

  const segments = buildHunks(lines)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-4 px-4 py-2 border-b border-edge shrink-0 text-[11px]">
        <span className="text-ok-ink font-medium">+{adds} added</span>
        <span className="text-bad-ink font-medium">-{removes} removed</span>
        <span className="text-subtle">{equals} unchanged</span>
      </div>
      <div className="flex-1 overflow-auto font-mono text-[11px] leading-5">
        {segments.map((seg, si) => {
          if (seg.type === 'collapsed') {
            if (expanded.has(si)) {
              return lines.slice(seg.from, seg.to + 1).map((line, li) => (
                <DiffLine key={`${si}-${li}`} line={line} />
              ))
            }
            return (
              <button key={si} onClick={() => setExpanded(prev => new Set([...prev, si]))}
                className="w-full flex items-center gap-2 px-4 py-0.5 text-[10px] text-subtle hover:bg-surface-hi transition-colors border-y border-edge/20">
                <span className="flex-1 border-t border-dashed border-edge/40" />
                <span className="shrink-0">↕ {seg.count} unchanged lines</span>
                <span className="flex-1 border-t border-dashed border-edge/40" />
              </button>
            )
          }
          return <DiffLine key={si} line={seg.line} />
        })}
      </div>
    </div>
  )
}

function DiffLine({ line }) {
  return (
    <div className={['flex gap-3 px-3 whitespace-pre',
      line.type === 'add'    ? 'bg-ok/10 text-ok-ink' : '',
      line.type === 'remove' ? 'bg-bad/10 text-bad-ink' : '',
      line.type === 'equal'  ? 'text-subtle/50' : '',
    ].join(' ')}>
      <span className="w-4 shrink-0 select-none text-right opacity-50">
        {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
      </span>
      <span className="w-8 shrink-0 select-none text-right opacity-40 tabular-nums">
        {line.type !== 'add' ? (line.line_a ?? '') : ''}
      </span>
      <span className="w-8 shrink-0 select-none text-right opacity-40 tabular-nums">
        {line.type !== 'remove' ? (line.line_b ?? '') : ''}
      </span>
      <span>{line.text}</span>
    </div>
  )
}

