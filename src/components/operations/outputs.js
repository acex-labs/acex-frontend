import { useState } from 'react'

// Open state that "Expand all" and "Collapse all" set: `signal` is a new {all, n} object on every click.
export function useOpen(initial, signal) {
  const [open, setOpen] = useState(initial)
  const [seen, setSeen] = useState(signal)
  if (signal !== seen) {
    setSeen(signal)
    if (signal.n) setOpen(signal.all)
  }
  return [open, setOpen]
}

// Whether any node answered raw commands.
export const hasOutputs = responses => responses.some(r => r.result?.outputs)

// The commands a run sent, in order.
export function runCommands(run) {
  if (run.request?.commands) return run.request.commands
  const answered = run.responses.find(r => r.result?.outputs)
  return answered ? answered.result.outputs.map(o => o.command) : []
}

export const isFailed = r => !!r.error || r.state === 'failed' || r.state === 'cancelled'

// The nodes that answered command `i` the same way, largest group first.
export function outputGroups(responses, i) {
  const groups = new Map()
  for (const r of responses) {
    const o = r.result?.outputs?.[i]
    if (!o) continue
    if (!groups.has(o.output)) groups.set(o.output, { output: o.output, nodes: [] })
    groups.get(o.output).nodes.push(r)
  }
  return [...groups.values()].sort((a, b) => b.nodes.length - a.nodes.length)
}

export const outputLines = text => text.replace(/\s+$/, '').split('\n')

// A line diff of `a` to `b`: lines kept, removed and added; null when the outputs are too long to compare.
export function lineDiff(a, b) {
  if (a.length * b.length > 4_000_000) return null
  const w = b.length + 1
  const lcs = new Uint32Array((a.length + 1) * w)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i * w + j] = a[i] === b[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1])
    }
  }
  const out = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] })
      i++
      j++
    } else if (lcs[(i + 1) * w + j] >= lcs[i * w + j + 1]) out.push({ type: 'del', text: a[i++] })
    else out.push({ type: 'add', text: b[j++] })
  }
  while (i < a.length) out.push({ type: 'del', text: a[i++] })
  while (j < b.length) out.push({ type: 'add', text: b[j++] })
  return out
}

// A diff cut down to its changed lines with `context` lines around them; what is left out becomes a gap.
export function hunks(diff, context = 1) {
  const keep = diff.map(() => false)
  diff.forEach((d, i) => {
    if (d.type === 'same') return
    for (let k = Math.max(0, i - context); k <= Math.min(diff.length - 1, i + context); k++) keep[k] = true
  })
  const out = []
  let hidden = 0
  diff.forEach((d, i) => {
    if (!keep[i]) {
      hidden++
      return
    }
    if (hidden) out.push({ type: 'gap', hidden })
    hidden = 0
    out.push(d)
  })
  if (hidden) out.push({ type: 'gap', hidden })
  return out
}

// How many lines differ: the larger of the lines removed and added.
export const changedLines = diff => Math.max(diff.filter(d => d.type === 'del').length, diff.filter(d => d.type === 'add').length)
