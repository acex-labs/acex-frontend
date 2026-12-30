import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { formatDateTime } from '../../time/time'
import { NodeName } from './NodeName'
import { Markdown } from './TaskTranscript'
import { SEVERITIES, TASK_STATES, compact, costText, duration, tokensOf } from './tasks'

// The worst first.
const SEVERITY_ORDER = ['critical', 'warning', 'info', 'ok']
const EDGE = { ok: '#16a34a', info: '#2563eb', warning: '#d97706', critical: '#dc2626' }

function Fact({ label, children }) {
  return (
    <tr>
      <td className="pr-4 py-0.5 align-top text-gray-500 whitespace-nowrap">{label}</td>
      <td className="py-0.5 text-gray-900">{children}</td>
    </tr>
  )
}

// A task's report as a page to print or save as PDF: in light colours whatever the theme, without the transcript.
// It is put next to the app, which the print styles hide, and printed once it is on the page; `onDone` comes after.
export default function PrintReport({ task, onDone }) {
  useEffect(() => {
    const title = document.title
    const day = (task.finished_at ?? task.created_at).slice(0, 10)
    document.title = `${task.agent_name} – task ${task.id} – ${day}`
    const done = () => { document.title = title; onDone() }
    window.addEventListener('afterprint', done, { once: true })
    // Let the hostnames that are cached render first.
    const timer = setTimeout(() => window.print(), 50)
    return () => { clearTimeout(timer); window.removeEventListener('afterprint', done); document.title = title }
  }, [task, onDone])

  const report = task.report
  const findings = report ? [...report.findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)) : []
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
            {task.rounds} rounds · {compact(tokensOf(task))} tokens{costText(task) ? ` · ${costText(task)}` : ''}
            {task.model ? ` · ${task.model}` : ''}
          </Fact>
          <Fact label="Agent">persona revision {task.revision} · ACE-X {task.acex_version}</Fact>
          <Fact label="Task">{link}</Fact>
        </tbody>
      </table>

      {report ? (
        <>
          <h2 className="text-[12pt] font-semibold mt-5 mb-1">Summary</h2>
          <Markdown>{report.summary}</Markdown>
          <h2 className="text-[12pt] font-semibold mt-5 mb-2">
            {findings.length ? `Findings (${findings.length})` : 'Findings: nothing to report'}
          </h2>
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
          <h2 className="text-[12pt] font-semibold mt-5 mb-1">Looked at</h2>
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
    </div>,
    document.body,
  )
}
