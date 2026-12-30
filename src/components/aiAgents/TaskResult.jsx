import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileDown, Loader2 } from 'lucide-react'
import { fetchAiRunEvents, fetchAllAiRunEvents } from '../../api/aiRuns'
import { fetchNode } from '../../api/inventory'
import { BTN_CLS } from './agent'
import { NodeLink } from './NodeName'
import DeliveryList from '../notifications/DeliveryList'
import PrintReport from './PrintReport'
import { Markdown } from './TaskTranscript'
import { SEVERITIES, TASK_STATES, isLive } from './tasks'

// The worst first.
const SEVERITY_ORDER = ['critical', 'warning', 'info', 'ok']
const BORDER = { ok: 'border-ok', info: 'border-brand', warning: 'border-warn', critical: 'border-bad' }
const BANNER = {
  ok: 'bg-ok/10 text-ok-ink border-ok',
  info: 'bg-brand/10 text-brand border-brand',
  warning: 'bg-warn/10 text-warn-ink border-warn',
  critical: 'bg-bad/10 text-bad-ink border-bad',
  failed: 'bg-bad/10 text-bad-ink border-bad',
  neutral: 'bg-surface-hi text-content border-edge',
}

function Banner({ tone, title, children }) {
  return (
    <div className={`rounded border-l-4 px-4 py-3 ${BANNER[tone] ?? BANNER.neutral}`}>
      <div className="text-sm font-semibold">{title}</div>
      {children && <div className="mt-1 text-xs text-content">{children}</div>}
    </div>
  )
}

// "3 findings: 1 critical, 2 warning"
function findingsText(findings) {
  if (!findings.length) return 'Nothing to report'
  const counts = SEVERITY_ORDER.map(s => [s, findings.filter(f => f.severity === s).length]).filter(([, n]) => n)
  return `${findings.length} finding${findings.length !== 1 ? 's' : ''}: ${counts.map(([s, n]) => `${n} ${SEVERITIES[s]?.label.toLowerCase() ?? s}`).join(', ')}`
}

function Finding({ finding }) {
  return (
    <li className={`rounded border border-edge border-l-4 ${BORDER[finding.severity] ?? 'border-edge'} px-4 py-3 space-y-2`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-content">{finding.title}</span>
        <span className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium ${SEVERITIES[finding.severity]?.cls ?? ''}`}>
          {SEVERITIES[finding.severity]?.label ?? finding.severity}
        </span>
      </div>
      {finding.nodes.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{finding.nodes.map(id => <NodeLink key={id} id={id} />)}</div>
      )}
      {finding.detail && <div className="text-xs text-subtle"><Markdown>{finding.detail}</Markdown></div>}
      {finding.suggested_action && (
        <div className="rounded bg-surface-hi px-3 py-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-0.5">Suggested action</div>
          <div className="text-content"><Markdown>{finding.suggested_action}</Markdown></div>
        </div>
      )}
    </li>
  )
}

function Report({ report }) {
  const findings = [...report.findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
  return (
    <>
      <Banner tone={report.severity} title={`${SEVERITIES[report.severity]?.label ?? report.severity} · ${findingsText(report.findings)}`}>
        <div className="text-sm leading-relaxed"><Markdown>{report.summary}</Markdown></div>
      </Banner>
      {findings.length > 0 && <ul className="space-y-2">{findings.map((f, n) => <Finding key={n} finding={f} />)}</ul>}
    </>
  )
}

// What the agent answered last, for a task that ended without a report.
function FinalAnswer({ id }) {
  const { data: entries, isLoading } = useQuery({ queryKey: ['ai-run-events', id], queryFn: () => fetchAiRunEvents(id) })
  if (isLoading) return null
  const answer = [...(entries ?? [])].reverse().find(e => e.kind === 'assistant' && e.data.text?.trim())
  if (!answer) return null
  return (
    <div className="rounded border border-edge px-4 py-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">The agent's last answer</div>
      <div className="text-sm text-content leading-relaxed"><Markdown>{answer.data.text}</Markdown></div>
    </div>
  )
}

// The nodes, sites and regions the agent asked about.
function Entities({ entities }) {
  if (!entities.length) return null
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">Looked at</div>
      <div className="flex flex-wrap gap-1.5 text-xs">
        {entities.map(e => (
          <span key={`${e.kind}:${e.ref}`} className="px-1.5 py-0.5 rounded bg-surface-hi border border-edge">
            {e.kind === 'node' && /^\d+$/.test(e.ref) ? <NodeLink id={e.ref} /> : <span className="text-content">{e.kind} {e.ref}</span>}
          </span>
        ))}
      </div>
    </div>
  )
}

// What came of the task: its report, worst finding first; why it failed or stopped; or that it is still going.
// The ids of the nodes a print of the task names: in its findings, in what it looked at and in its tool calls.
function nodeIdsOf(task, entries) {
  const ids = [
    ...(task.report?.findings ?? []).flatMap(f => f.nodes),
    ...(task.entities ?? []).filter(e => e.kind === 'node' && /^\d+$/.test(e.ref)).map(e => e.ref),
    ...entries.filter(e => e.kind === 'assistant').flatMap(e => e.data.tool_calls ?? [])
      .flatMap(call => [call.arguments?.node_id, call.arguments?.node_ids].flat()),
  ]
  return [...new Set(ids.filter(id => id != null && /^\d+$/.test(String(id))).map(String))]
}

export default function TaskResult({ task, onTranscript }) {
  const queryClient = useQueryClient()
  const [print, setPrint] = useState(null) // 'preparing' | { entries } | null
  const [printError, setPrintError] = useState(null)
  const printed = useCallback(() => setPrint(null), [])
  // The whole transcript and the hostnames it names, read before the page is printed.
  const preparePrint = async () => {
    setPrint('preparing')
    setPrintError(null)
    try {
      const entries = await fetchAllAiRunEvents(task.id)
      await Promise.all(nodeIdsOf(task, entries).map(id =>
        queryClient.fetchQuery({ queryKey: ['node', id], queryFn: () => fetchNode(id), staleTime: 300_000 }).catch(() => null)))
      setPrint({ entries })
    } catch (e) {
      setPrint(null)
      setPrintError(e)
    }
  }
  const state = TASK_STATES[task.state]?.label ?? task.state
  let outcome
  if (task.report) outcome = <Report report={task.report} />
  else if (isLive(task)) {
    outcome = (
      <Banner tone="neutral" title={<span className="inline-flex items-center gap-2"><Loader2 size={13} className="animate-spin" /> The agent is working</span>}>
        Its report shows here when it is done.{' '}
        <button onClick={onTranscript} className="text-brand hover:underline">Follow it in the transcript</button>
      </Banner>
    )
  } else if (task.state === 'succeeded') {
    outcome = (
      <>
        <Banner tone="neutral" title="Done, without a report">The agent answered in prose instead of making a report.</Banner>
        <FinalAnswer id={task.id} />
      </>
    )
  } else {
    outcome = (
      <>
        <Banner tone={task.state === 'failed' ? 'failed' : 'warning'} title={state}>{task.error}</Banner>
        <FinalAnswer id={task.id} />
      </>
    )
  }
  return (
    <div className="max-w-4xl space-y-4">
      {!isLive(task) && (
        <div className="flex justify-end -mb-2">
          {printError && <span className="mr-2 self-center text-[11px] text-bad-ink">The transcript could not be read (HTTP {printError.status ?? '?'}).</span>}
          <button onClick={preparePrint} disabled={print != null} title="Print the report and how the agent worked, or save it as PDF" className={BTN_CLS}>
            {print === 'preparing' ? <Loader2 size={11} className="animate-spin" /> : <FileDown size={11} />} Download PDF
          </button>
        </div>
      )}
      {outcome}
      {task.deliveries?.length > 0 && (
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">Sent to</div>
          <DeliveryList deliveries={task.deliveries} />
        </div>
      )}
      <Entities entities={task.entities ?? []} />
      {print?.entries && <PrintReport task={task} entries={print.entries} onDone={printed} />}
    </div>
  )
}
