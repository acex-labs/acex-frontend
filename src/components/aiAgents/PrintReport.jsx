import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { formatDateTime } from '../../time/time'
import { NodeName } from './NodeName'
import { Markdown } from './TaskTranscript'
import { SEVERITIES, TASK_STATES, compact, costText, duration, tokensOf, toolOutput } from './tasks'

// The worst first.
const SEVERITY_ORDER = ['critical', 'warning', 'info', 'ok']
const EDGE = { ok: '#16a34a', info: '#2563eb', warning: '#d97706', critical: '#dc2626' }
// The tools that show as a part of their own: a plan as its checklist, the report as the report.
const SHOWN_ELSEWHERE = ['plan', 'report']
const NODE_ARGUMENTS = ['node_id', 'node_ids']
// The lines of a tool's result the appendix shows at most.
const RESULT_LINES = 40

// How the agent worked, in order: its notes between tool calls, its plans, and each tool call, numbered, with its
// result.
function stepsOf(entries) {
  const results = new Map(entries.filter(e => e.kind === 'tool_result').map(e => [e.data.call_id, e.data]))
  const steps = []
  let n = 0
  for (const entry of entries) {
    if (entry.kind === 'assistant') {
      if (entry.data.text?.trim()) steps.push({ kind: 'note', text: entry.data.text })
      for (const call of entry.data.tool_calls ?? []) {
        if (!SHOWN_ELSEWHERE.includes(call.name)) steps.push({ kind: 'call', n: ++n, call, result: results.get(call.id) })
      }
    } else if (entry.kind === 'plan') {
      steps.push({ kind: 'plan', data: entry.data })
    }
  }
  return steps
}

function Heading({ children }) {
  return <h2 className="text-[12pt] font-semibold mt-6 mb-2 break-after-avoid">{children}</h2>
}

function Fact({ label, children }) {
  return (
    <tr>
      <td className="pr-4 py-0.5 align-top text-gray-500 whitespace-nowrap">{label}</td>
      <td className="py-0.5 text-gray-900">{children}</td>
    </tr>
  )
}

// A tool call's arguments, with the nodes it names by their hostnames.
function Arguments({ call }) {
  if (!call.arguments) return <span>{call.raw_arguments}</span>
  return Object.entries(call.arguments).map(([key, value], i) => (
    <span key={key}>
      {i > 0 && ', '}
      <span className="text-gray-500">{key}=</span>
      {NODE_ARGUMENTS.includes(key)
        ? [value].flat().map((id, j) => <span key={id}>{j > 0 && ','}<NodeName id={id} /></span>)
        : typeof value === 'string' ? value : JSON.stringify(value)}
    </span>
  ))
}

function outcomeOf(result) {
  if (!result) return { text: 'no result', cls: 'text-gray-500' }
  const { error } = toolOutput(result.output)
  return error ? { text: `error: ${error}`, cls: 'text-red-700' } : { text: 'ok', cls: 'text-green-700' }
}

function Plan({ data, returned }) {
  return (
    <div className="my-2 pl-3 border-l-2 border-gray-300 break-inside-avoid">
      <div className="font-semibold">Plan{data.goal ? `: ${data.goal}` : ''}</div>
      <ul className="mt-1">
        {(data.steps ?? []).map((step, i) => (
          <li key={i}>{step.tool && returned.has(step.tool) ? '☑' : '☐'} {step.description}{step.tool ? ` (${step.tool})` : ''}</li>
        ))}
      </ul>
    </div>
  )
}

function Walkthrough({ steps }) {
  const returned = new Set(
    steps.filter(s => s.kind === 'call' && s.result && !toolOutput(s.result.output).error).map(s => s.call.name),
  )
  return steps.map((step, i) => {
    if (step.kind === 'note') return <div key={i} className="my-2 italic text-gray-700"><Markdown>{step.text}</Markdown></div>
    if (step.kind === 'plan') return <Plan key={i} data={step.data} returned={returned} />
    const outcome = outcomeOf(step.result)
    return (
      <div key={i} className="my-1 pl-1 text-[9.5pt] break-inside-avoid">
        <span className="tabular-nums text-gray-500">{step.n}.</span>{' '}
        <span className="font-mono font-semibold">{step.call.name}</span>
        {' · '}<span className="font-mono"><Arguments call={step.call} /></span>
        {' · '}<span className={outcome.cls}>{outcome.text}</span>
      </div>
    )
  })
}

// What each tool returned, cut to RESULT_LINES lines.
function Appendix({ steps }) {
  const calls = steps.filter(s => s.kind === 'call' && s.result)
  if (!calls.length) return null
  return (
    <div className="break-before-page">
      <Heading>Appendix: what the tools returned</Heading>
      {calls.map(step => {
        const lines = toolOutput(step.result.output).pretty.split('\n')
        return (
          <div key={step.n} className="mb-3">
            <div className="text-[9.5pt] font-semibold break-after-avoid">
              {step.n}. <span className="font-mono">{step.call.name}</span>
            </div>
            <pre className="mt-1 p-2 bg-gray-50 border border-gray-200 text-[8pt] leading-snug whitespace-pre-wrap break-all">
              {lines.slice(0, RESULT_LINES).join('\n')}
              {lines.length > RESULT_LINES && `\n… ${lines.length - RESULT_LINES} more lines`}
            </pre>
          </div>
        )
      })}
    </div>
  )
}

// A task's report as a page to print or save as PDF, in light colours whatever the theme: the report, then how the
// agent worked on it, then what its tools returned. It is put next to the app, which the print styles hide, and
// printed once it is on the page; `onDone` comes after.
export default function PrintReport({ task, entries, onDone }) {
  useEffect(() => {
    const title = document.title
    const day = (task.finished_at ?? task.created_at).slice(0, 10)
    document.title = `${task.agent_name} – task ${task.id} – ${day}`
    const done = () => { document.title = title; onDone() }
    window.addEventListener('afterprint', done, { once: true })
    const timer = setTimeout(() => window.print(), 50)
    return () => { clearTimeout(timer); window.removeEventListener('afterprint', done); document.title = title }
  }, [task, onDone])

  const report = task.report
  const findings = report ? [...report.findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)) : []
  const steps = stepsOf(entries)
  const calls = steps.filter(s => s.kind === 'call').length
  const link = `${window.location.origin}/autopilot/tasks/${task.id}`

  return createPortal(
    <div className="print-report hidden print:block bg-white text-gray-900 text-[11pt] leading-relaxed p-2">
      <div className="text-[9pt] uppercase tracking-wider text-gray-500">ACE-X · AI agent report</div>
      <h1 className="text-[16pt] font-semibold mt-1">{task.agent_name}</h1>
      <p className="mt-2 whitespace-pre-wrap">{task.task}</p>

      <table className="mt-3 text-[9pt]">
        <tbody>
          <Fact label="Outcome">{TASK_STATES[task.state]?.label ?? task.state}{report ? ` · ${SEVERITIES[report.severity]?.label ?? report.severity}` : ''}</Fact>
          <Fact label="Assigned">{formatDateTime(task.created_at)} by {task.started_by}</Fact>
          <Fact label="Took">{duration(task.started_at ?? task.created_at, task.finished_at)}</Fact>
          <Fact label="Used">
            {task.rounds} rounds · {calls} tool calls · {compact(tokensOf(task))} tokens{costText(task) ? ` · ${costText(task)}` : ''}
            {task.model ? ` · ${task.model}` : ''}
          </Fact>
          <Fact label="Agent">persona revision {task.revision} · ACE-X {task.acex_version}</Fact>
          <Fact label="Task">{link}</Fact>
        </tbody>
      </table>

      {report ? (
        <>
          <Heading>Summary</Heading>
          <Markdown>{report.summary}</Markdown>
          <Heading>{findings.length ? `Findings (${findings.length})` : 'Findings: nothing to report'}</Heading>
          {findings.map((finding, n) => (
            <div key={n} className="mb-3 pl-3 break-inside-avoid" style={{ borderLeft: `3pt solid ${EDGE[finding.severity] ?? '#9ca3af'}` }}>
              <div className="font-semibold">
                {finding.title} <span className="font-normal text-gray-500">· {SEVERITIES[finding.severity]?.label ?? finding.severity}</span>
              </div>
              {finding.nodes.length > 0 && (
                <div className="text-[9pt] text-gray-600">
                  {finding.nodes.map((id, i) => <span key={id}>{i > 0 && ', '}<NodeName id={id} /></span>)}
                </div>
              )}
              {finding.detail && <div className="mt-1"><Markdown>{finding.detail}</Markdown></div>}
              {finding.suggested_action && (
                <div className="mt-1"><span className="font-semibold">Suggested action: </span>{finding.suggested_action}</div>
              )}
            </div>
          ))}
        </>
      ) : (
        <p className="mt-5">No report{task.error ? `: ${task.error}` : '.'}</p>
      )}

      {task.entities?.length > 0 && (
        <>
          <Heading>Looked at</Heading>
          <p className="text-[9pt]">
            {task.entities.map((e, i) => (
              <span key={`${e.kind}:${e.ref}`}>
                {i > 0 && ', '}
                {e.kind === 'node' && /^\d+$/.test(e.ref) ? <NodeName id={e.ref} /> : `${e.kind} ${e.ref}`}
              </span>
            ))}
          </p>
        </>
      )}

      {steps.length > 0 && (
        <>
          <Heading>What the agent did</Heading>
          <Walkthrough steps={steps} />
        </>
      )}
      <Appendix steps={steps} />
    </div>,
    document.body,
  )
}
