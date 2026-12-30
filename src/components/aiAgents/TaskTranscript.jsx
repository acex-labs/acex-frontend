import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, ChevronDown, ChevronRight, Circle, FileText, Loader2, Minus, TriangleAlert } from 'lucide-react'
import { formatClock } from '../../time/time'
import { NodeName } from './NodeName'
import { TASK_STATES, argumentsText, compact, isLive, toolOutput } from './tasks'
import { useTranscript } from './useTranscript'

const MARKDOWN = {
  p: ({ children }) => <p className="mb-1.5 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-1.5 pl-4 list-disc space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="mb-1.5 pl-4 list-decimal space-y-0.5">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-content">{children}</strong>,
  code: ({ inline, children }) => inline
    ? <code className="bg-surface-hi px-1 py-0.5 rounded text-[10px] text-brand">{children}</code>
    : <pre className="bg-surface-hi p-2 rounded text-[10px] overflow-x-auto mb-1.5"><code>{children}</code></pre>,
  h1: ({ children }) => <p className="font-semibold text-content mb-1">{children}</p>,
  h2: ({ children }) => <p className="font-semibold text-content mb-1">{children}</p>,
  h3: ({ children }) => <p className="font-medium text-content mb-0.5">{children}</p>,
}

export function Markdown({ children }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>{children}</ReactMarkdown>
}

// The tools that show as entries of their own: a plan as its checklist, a report on top of the task.
const SHOWN_ELSEWHERE = ['plan', 'report']

function StatusIcon({ status }) {
  if (status === 'running') return <Loader2 size={11} className="animate-spin text-brand/70" />
  if (status === 'error') return <TriangleAlert size={11} className="text-warn-ink" />
  if (status === 'ok') return <Check size={11} className="text-brand" />
  if (status === 'skipped') return <Minus size={11} className="text-subtle/50" />
  return <Circle size={11} className="text-subtle/40" />
}

// The arguments that name nodes by id.
const NODE_ARGUMENTS = ['node_id', 'node_ids']

// A tool call's arguments in a line, with the nodes it names by their hostnames.
function Arguments({ call }) {
  const args = call.arguments
  if (!args) return <span className="font-mono text-subtle truncate">{call.raw_arguments}</span>
  const entries = Object.entries(args)
  return (
    <span className="font-mono text-subtle truncate" title={argumentsText(call)}>
      {entries.map(([key, value], n) => (
        <span key={key}>
          {n > 0 && ', '}
          {key}=
          {NODE_ARGUMENTS.includes(key)
            ? [value].flat().map((id, i) => <span key={id} className="text-content">{i > 0 && ','}<NodeName id={id} /></span>)
            : typeof value === 'string' ? value : JSON.stringify(value)}
        </span>
      ))}
    </span>
  )
}

// One tool call: its name and arguments in a line, and what it returned when opened.
function ToolCallRow({ call, result, live }) {
  const [open, setOpen] = useState(false)
  const output = result ? toolOutput(result.output) : null
  const status = output ? (output.error ? 'error' : 'ok') : live ? 'running' : 'skipped'
  return (
    <li className="text-[11px]">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-1.5 text-left hover:bg-surface-hi rounded px-1 py-0.5">
        {open ? <ChevronDown size={11} className="text-subtle shrink-0" /> : <ChevronRight size={11} className="text-subtle shrink-0" />}
        <StatusIcon status={status} />
        <span className="font-mono text-content shrink-0">{call.name}</span>
        <Arguments call={call} />
        {output?.error && <span className="ml-auto text-warn-ink truncate max-w-[40%]" title={output.error}>{output.error}</span>}
      </button>
      {open && (
        <div className="ml-6 mt-1 mb-2 space-y-1">
          <pre className="max-h-40 overflow-auto rounded bg-surface-hi p-2 text-[10px] text-content">{JSON.stringify(call.arguments ?? call.raw_arguments, null, 2)}</pre>
          {output
            ? <pre className="max-h-64 overflow-auto rounded bg-surface-hi p-2 text-[10px] text-content whitespace-pre-wrap break-all">{output.pretty}</pre>
            : <p className="text-[10px] text-subtle">{live ? 'Running…' : 'No result: the task ended before it.'}</p>}
        </div>
      )}
    </li>
  )
}

// A plan: its steps, ticked off by the calls to their tools that have returned.
function Plan({ data, returned }) {
  return (
    <div className="rounded border border-edge px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">Plan{data.goal ? ` · ${data.goal}` : ''}</div>
      <ul className="space-y-0.5">
        {(data.steps ?? []).map((step, n) => (
          <li key={n} className="flex items-start gap-1.5 text-[11px]">
            <span className="mt-[2px]"><StatusIcon status={step.tool && returned.has(step.tool) ? 'ok' : 'pending'} /></span>
            <span className="text-content">{step.description}</span>
            {step.tool && <span className="font-mono text-subtle">{step.tool}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Divider({ children, time, cls = 'text-subtle' }) {
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <div className="flex-1 h-px bg-edge" />
      <span className={cls}>{children}</span>
      {time && <span className="text-subtle/70 tabular-nums">{formatClock(time)}</span>}
      <div className="flex-1 h-px bg-edge" />
    </div>
  )
}

// What ACE-X told the agent before its task: the platform's knowledge, the organization's and the agent's persona.
function Instructions({ texts }) {
  const [open, setOpen] = useState(false)
  if (!texts.length) return null
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1 text-[11px] text-subtle hover:text-content">
        {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        <FileText size={11} /> What the agent was told before its task
      </button>
      {open && (
        <pre className="mt-1 max-h-72 overflow-auto rounded border border-edge bg-surface-hi p-2 text-[10px] text-content whitespace-pre-wrap">
          {texts.join('\n\n')}
        </pre>
      )}
    </div>
  )
}

function Entry({ entry, results, returned, live, isTask }) {
  const { kind, data } = entry
  if (kind === 'message') {
    if (isTask) return null
    return <p className="text-[11px] text-subtle italic whitespace-pre-wrap">ACE-X to the agent: {data.text}</p>
  }
  if (kind === 'assistant') {
    const calls = (data.tool_calls ?? []).filter(call => !SHOWN_ELSEWHERE.includes(call.name))
    return (
      <div className="space-y-1">
        {data.text?.trim() && <div className="text-xs text-content"><Markdown>{data.text}</Markdown></div>}
        {calls.length > 0 && (
          <ul className="space-y-0.5">
            {calls.map(call => <ToolCallRow key={call.id} call={call} result={results.get(call.id)} live={live} />)}
          </ul>
        )}
      </div>
    )
  }
  if (kind === 'plan') return <Plan data={data} returned={returned} />
  if (kind === 'report') return <Divider cls="text-brand">Reported · {data.severity}</Divider>
  if (kind === 'state') {
    const state = TASK_STATES[data.state]
    return <Divider time={entry.created_at} cls={data.error ? 'text-bad-ink' : 'text-subtle'}>{state?.label ?? data.state}{data.error ? `: ${data.error}` : ''}</Divider>
  }
  if (kind === 'usage') {
    return (
      <p className="text-[10px] text-subtle/70 tabular-nums">
        {data.model ?? 'Model'} · {compact(data.prompt_tokens)} in · {compact(data.completion_tokens)} out
        {data.cost != null && ` · ${data.cost.toFixed(4)} ${data.currency ?? ''}`}
      </p>
    )
  }
  if (kind === 'error') return <p className="text-[11px] text-bad-ink">{data.message}</p>
  return null // a tool call's progress and its result show on the call
}

// The task's transcript as it reads: what the agent was told, then each round's text, tool calls and plan.
export default function TaskTranscript({ task }) {
  const { entries, following, error } = useTranscript(task.id)
  const bottom = useRef(null)
  const live = following && isLive(task)

  useEffect(() => {
    if (live) bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [entries.length, live])

  const results = new Map(entries.filter(e => e.kind === 'tool_result').map(e => [e.data.call_id, e.data]))
  const returned = new Set([...results.values()].filter(r => !toolOutput(r.output).error).map(r => r.name))
  const system = entries.filter(e => e.kind === 'message' && e.data.role === 'system').map(e => e.data.text)
  const taskSeq = entries.find(e => e.kind === 'message' && e.data.role === 'user')?.seq

  return (
    <div className="space-y-2">
      <Instructions texts={system} />
      {entries
        .filter(e => !(e.kind === 'message' && e.data.role === 'system'))
        .map(entry => (
          <Entry key={entry.seq} entry={entry} results={results} returned={returned} live={live} isTask={entry.seq === taskSeq} />
        ))}
      {live && (
        <div className="flex items-center gap-1.5 text-[11px] text-subtle">
          <Loader2 size={11} className="animate-spin" /> The agent is working…
        </div>
      )}
      {error && <p className="text-[11px] text-bad-ink">The transcript could not be read (HTTP {error.status}).</p>}
      <div ref={bottom} />
    </div>
  )
}
