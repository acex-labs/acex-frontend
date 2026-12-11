import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { changedLines, hunks, isFailed, lineDiff, outputGroups, outputLines, useOpen } from './outputs'

const DOT = { succeeded: 'bg-green-400', failed: 'bg-red-400', cancelled: 'bg-red-400' }
const hostOf = r => r.hostname ?? `Node ${r.node_id}`

// What one node answered to raw commands: each command and its output.
export function CommandOutputs({ outputs }) {
  return outputs.map((o, i) => (
    <div key={i} className="border-t border-edge">
      <div className="px-3 py-1 text-[11px] font-mono text-brand bg-surface-hi">$ {o.command}</div>
      <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-content">{o.output || ' '}</pre>
    </div>
  ))
}

function NodeChips({ nodes, limit = 10 }) {
  const [all, setAll] = useState(false)
  const shown = all ? nodes : nodes.slice(0, limit)
  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map(r => (
        <span key={r.job_id} className="px-2 py-0.5 rounded bg-surface-hi text-[11px] font-mono text-content">{hostOf(r)}</span>
      ))}
      {nodes.length > limit && (
        <button onClick={() => setAll(a => !a)} className="px-1.5 text-[11px] text-brand hover:underline">
          {all ? 'fewer' : `+${nodes.length - limit} more`}
        </button>
      )}
    </div>
  )
}

// A failed node in one line; it opens to the whole error.
function FailedRow({ response, signal }) {
  const [open, setOpen] = useOpen(false, signal)
  const first = response.error?.split('\n')[0]
  return (
    <div className="border border-red-500/30 rounded-md overflow-hidden">
      <button
        onClick={() => response.error && setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left bg-red-500/10 hover:bg-red-500/15"
      >
        <ChevronRight size={12} className={`shrink-0 text-subtle transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="text-xs font-semibold text-content shrink-0">{hostOf(response)}</span>
        {response.state !== 'failed' && <span className="text-[10px] font-semibold uppercase tracking-wider text-red-400">{response.state}</span>}
        <span className="ml-auto text-[11px] font-mono text-red-400 truncate" title={first}>{first}</span>
      </button>
      {open && <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-red-400 border-t border-red-500/30">{response.error}</pre>}
    </div>
  )
}

// Nodes that failed or are still running, above the answers.
function Unanswered({ responses, signal }) {
  const failed = responses.filter(isFailed)
  const pending = responses.filter(r => !isFailed(r) && !r.result)
  if (!failed.length && !pending.length) return null
  return (
    <div className="space-y-1.5">
      {failed.map(r => <FailedRow key={r.job_id} response={r} signal={signal} />)}
      {pending.length > 0 && (
        <div className="text-[11px] text-subtle">
          Waiting for {pending.length} node{pending.length === 1 ? '' : 's'}: {pending.map(hostOf).join(', ')}
        </div>
      )}
    </div>
  )
}

// Some lines of an output, with the rest behind a button.
function Output({ text, limit = 12, signal }) {
  const lines = outputLines(text)
  const [full, setFull] = useOpen(false, signal)
  const shown = full ? lines : lines.slice(0, limit)
  return (
    <div>
      {text.trim() ? (
        <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-content">{shown.join('\n')}</pre>
      ) : (
        <div className="px-3 py-2 text-[11px] italic text-subtle">(no output)</div>
      )}
      {lines.length > limit && (
        <button onClick={() => setFull(f => !f)} className="px-3 pb-2 text-[11px] text-brand hover:underline">
          {full ? 'Show less' : `Show all ${lines.length} lines`}
        </button>
      )}
    </div>
  )
}

const CommandHead = ({ command, children }) => (
  <div className="px-3 py-1 flex items-center gap-3 bg-surface-hi">
    <span className="text-[11px] font-mono text-brand">$ {command}</span>
    <span className="ml-auto text-[11px] text-subtle">{children}</span>
  </div>
)

// One node at a time, picked from a row of chips.
export function TabsView({ responses }) {
  const [picked, setPicked] = useState(null)
  const current = responses.find(r => r.job_id === picked) ?? responses.find(isFailed) ?? responses[0]
  if (!current) return null
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {responses.map(r => (
          <button
            key={r.job_id}
            onClick={() => setPicked(r.job_id)}
            className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-mono ${
              r === current ? 'border-brand/50 bg-surface-hi text-content' : 'border-edge text-subtle hover:text-content'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${DOT[r.state] ?? 'bg-amber-400'}`} />
            {hostOf(r)}
          </button>
        ))}
      </div>
      <div className="border border-edge rounded-md overflow-hidden">
        {current.error && <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-red-400">{current.error}</pre>}
        {current.result?.outputs && <CommandOutputs outputs={current.result.outputs} />}
        {!current.error && !current.result && <div className="px-3 py-2 text-[11px] text-subtle">No answer yet.</div>}
      </div>
    </div>
  )
}

const DIFF_LINE = {
  same: 'text-subtle',
  del: 'bg-red-500/10 text-red-400',
  add: 'bg-green-500/10 text-green-400',
}
const SIGN = { same: ' ', del: '−', add: '+' }

function DiffLines({ diff }) {
  return (
    <div className="py-1 text-[11px] font-mono leading-relaxed">
      {hunks(diff, 1).map((h, i) =>
        h.type === 'gap' ? (
          <div key={i} className="px-3 text-subtle/60">··· {h.hidden} unchanged line{h.hidden === 1 ? '' : 's'}</div>
        ) : (
          <div key={i} className={`px-3 whitespace-pre-wrap break-all ${DIFF_LINE[h.type]}`}>
            <span className="select-none mr-2">{SIGN[h.type]}</span>{h.text || ' '}
          </div>
        ),
      )}
    </div>
  )
}

// What most nodes answered, once; for each node that answered otherwise, only the lines that differ.
function CommonOutput({ group, total, signal }) {
  const [open, setOpen] = useOpen(false, signal)
  const lines = outputLines(group.output)
  return (
    <div className="border-t border-edge">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-surface-hi">
        <ChevronRight size={12} className={`shrink-0 text-subtle transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="text-[11px] text-content">
          {group.nodes.length === total ? `Same on all ${total} nodes` : `The common answer, ${group.nodes.length} of ${total} nodes`}
        </span>
        <span className="text-[11px] text-subtle">{lines.length} line{lines.length === 1 ? '' : 's'}</span>
      </button>
      {open && <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-content border-t border-edge">{lines.join('\n') || ' '}</pre>}
      {group.nodes.length < total && (
        <div className="px-3 pb-2"><NodeChips nodes={group.nodes} /></div>
      )}
    </div>
  )
}

// Per command, the most common answer once, then each other answer as its differences from that one.
export function DiffView({ responses, commands, signal }) {
  return (
    <div className="space-y-4">
      <Unanswered responses={responses} signal={signal} />
      {commands.map((command, i) => {
        const groups = outputGroups(responses, i)
        if (!groups.length) return null
        const [common, ...others] = groups
        const total = groups.reduce((n, g) => n + g.nodes.length, 0)
        const baseLines = outputLines(common.output)
        return (
          <section key={i} className="border border-edge rounded-md overflow-hidden">
            <CommandHead command={command}>
              {others.length === 0 ? (total > 1 ? `identical on all ${total} nodes` : '') : `${others.reduce((n, g) => n + g.nodes.length, 0)} of ${total} nodes differ`}
            </CommandHead>
            <CommonOutput group={common} total={total} signal={signal} />
            {others.map((g, k) => {
              const diff = lineDiff(baseLines, outputLines(g.output))
              return (
                <div key={k} className="border-t border-edge">
                  <div className="px-3 pt-2 flex items-center gap-3">
                    <NodeChips nodes={g.nodes} />
                    {diff && <span className="ml-auto shrink-0 text-[11px] text-subtle">{changedLines(diff)} line{changedLines(diff) === 1 ? '' : 's'} differ</span>}
                  </div>
                  {diff ? <DiffLines diff={diff} /> : <Output text={g.output} signal={signal} />}
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
