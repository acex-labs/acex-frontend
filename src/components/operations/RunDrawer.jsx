import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Download, Maximize2, Minimize2, X } from 'lucide-react'
import { downloadReport, fetchRun } from '../../api/operations'
import JobStateBadge from '../jobs/JobStateBadge'
import FailureNote from '../jobs/FailureNote'
import { JOB_FAILURES } from '../nodes/nodeStatus'
import { formatDuration, formatTime } from '../jobs/jobs'
import { PatchChanges, PatchText, Unrendered } from './PatchParts'
import { FINISHED, runDuration, runProgress, runSummary } from './runs'
import ActionResult from './ActionResult'
import { actionOfRun, actionSummary, useActions } from './actions'
import { CommandOutputs, DiffView, TabsView } from './OutputViews'
import { hasOutputs, runCommands, useOpen } from './outputs'

// A ping's abstract result: packets back of sent, success rate and round-trip times.
function PingResult({ result }) {
  const rtt = result.rtt_avg_ms != null ? ` · rtt ${result.rtt_min_ms}/${result.rtt_avg_ms}/${result.rtt_max_ms} ms` : ''
  return (
    <div className={`px-3 py-2 text-xs font-mono border-t border-edge ${result.success ? 'text-green-400' : 'text-red-400'}`}>
      {result.received}/{result.sent} received · {result.success_rate}%{rtt}
    </div>
  )
}

const OUTCOMES = {
  applied: { label: 'Applied and verified', className: 'text-green-400' },
  residual: { label: 'Applied, but the node still differs', className: 'text-amber-400' },
  changed: { label: 'Not sent: the node renders another patch than the plan by now', className: 'text-subtle' },
}

// A rendered patch, or what an apply did: its outcome, what was sent and answered, and what still differs.
function PatchResult({ result }) {
  const outcome = OUTCOMES[result.outcome]
  return (
    <div className="border-t border-edge">
      {outcome && <div className={`px-3 py-1.5 text-[11px] ${outcome.className}`}>{outcome.label}</div>}
      {result.patch && <PatchText patch={result.patch} />}
      {result.output && <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-subtle border-t border-edge">{result.output}</pre>}
      {result.changes?.length > 0 && (
        <div className="border-t border-edge">
          {outcome && <div className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-widest text-subtle">Still differs</div>}
          <PatchChanges changes={result.changes} />
        </div>
      )}
      {result.unrendered?.length > 0 && <Unrendered changes={result.unrendered} />}
    </div>
  )
}

const isPatch = result => !!result && ('patch_hash' in result || 'outcome' in result)

// A node's answer in one line, for its collapsed row: the error, how many commands answered, what a patch changes
// and how its apply went, or an action's answer.
function responseSummary(response, action) {
  if (response.error) return JOB_FAILURES[response.error_category]?.label ?? response.error.split('\n')[0]
  const result = response.result
  if (!result) return null
  if (result.outputs) return `${result.outputs.length} command${result.outputs.length === 1 ? '' : 's'}`
  if ('outcome' in result) return result.outcome
  if ('patch_hash' in result) return result.in_sync ? 'in sync' : `${result.changes.length} change${result.changes.length === 1 ? '' : 's'}`
  return actionSummary(result, action)
}

// One node's response: a row with its outcome in short, opening to the full output. `action` is the action the
// run ran, if it ran one.
function Response({ response, action, signal }) {
  const [open, setOpen] = useOpen(false, signal)
  const summary = responseSummary(response, action)
  const hasDetail = !!(response.error || response.result)
  return (
    <div className="border border-edge rounded-md overflow-hidden">
      <button
        onClick={() => hasDetail && setOpen(o => !o)}
        className={`w-full flex items-center gap-2 px-3 py-1.5 text-left ${hasDetail ? 'hover:bg-surface-hi' : 'cursor-default'}`}
      >
        <ChevronRight
          size={12}
          className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''} ${hasDetail ? 'text-subtle' : 'text-transparent'}`}
        />
        <span className="text-xs font-semibold text-content shrink-0">{response.hostname ?? `Node ${response.node_id}`}</span>
        <JobStateBadge state={response.state} />
        {summary && (
          <span className={`ml-auto text-[11px] font-mono truncate ${response.error ? 'text-red-400' : 'text-subtle'}`} title={summary}>
            {summary}
          </span>
        )}
      </button>
      {open && response.error && <FailureNote category={response.error_category} className="m-3 mb-0" />}
      {open && response.error && (
        <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-red-400 border-t border-edge">{response.error}</pre>
      )}
      {open && response.result?.outputs && <CommandOutputs outputs={response.result.outputs} />}
      {open && response.result && 'sent' in response.result && <PingResult result={response.result} />}
      {open && response.result && action && !('sent' in response.result) && <ActionResult result={response.result} action={action} />}
      {open && isPatch(response.result) && <PatchResult result={response.result} />}
    </div>
  )
}

const VIEWS = [['list', 'List'], ['tabs', 'Tabs'], ['diff', 'Diff']]

// State that is kept in the browser between runs.
function useStored(key, initial) {
  const [value, setValue] = useState(() => JSON.parse(localStorage.getItem(key) ?? JSON.stringify(initial)))
  return [value, v => { localStorage.setItem(key, JSON.stringify(v)); setValue(v) }]
}

const controlClass = active =>
  `px-2.5 py-1 text-[11px] border border-edge ${active ? 'bg-surface-hi text-content' : 'text-subtle hover:text-content'}`

// A run's details: progress while it runs, then every node's response; the report downloads as CSV or JSON.
export default function RunDrawer({ runId, onClose }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const { data: run } = useQuery({
    queryKey: ['run', runId],
    queryFn: () => fetchRun(runId),
    refetchInterval: query => (FINISHED.includes(query.state.data?.state) ? false : 2000),
  })
  const progress = run ? runProgress(run) : null
  const [view, setView] = useStored('acex.runView', 'list')
  const [wide, setWide] = useStored('acex.runWide', false)
  const [signal, setSignal] = useState({ all: false, n: 0 })
  const expand = all => setSignal(s => ({ all, n: s.n + 1 }))
  const { byName } = useActions()
  const action = byName[actionOfRun(run?.type)]

  // While the run is going, its running time counts up every second.
  const running = !!run && !FINISHED.includes(run.state)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])
  const answered = !!run && hasOutputs(run.responses)
  const shown = answered && VIEWS.some(([key]) => key === view) ? view : 'list'
  const took = run?.finished_at ? `Took ${formatDuration(runDuration(run))}`
    : running ? `Running for ${formatDuration(runDuration(run, now))}` : null

  return (
    <>
      <div className="absolute inset-0 z-20 bg-black/20" onClick={onClose} />
      <aside className={`absolute inset-y-0 right-0 z-30 w-full ${wide ? 'max-w-5xl' : 'max-w-xl'} bg-surface border-l border-edge shadow-2xl overflow-auto`}>
        <div className="px-4 py-3 border-b border-edge flex items-center gap-2">
          <h2 className="text-sm font-semibold text-content">Run {runId}</h2>
          {run && <JobStateBadge state={run.state} />}
          <button onClick={() => setWide(!wide)} title={wide ? 'Narrower' : 'Wider'} className="ml-auto text-subtle hover:text-content">
            {wide ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button onClick={onClose} className="text-subtle hover:text-content"><X size={14} /></button>
        </div>
        {run && (
          <div className="p-4 space-y-4">
            <div className="text-[11px] text-subtle space-y-1">
              <div className="font-mono text-content break-all">{runSummary(run)}</div>
              <div>Ordered by {run.created_by} · {formatTime(run.created_at)}{took && ` · ${took}`}</div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-subtle mb-1">
                <span>{progress.done} of {progress.total} nodes done</span>
                {progress.failed > 0 && <span className="text-red-400">{progress.failed} failed</span>}
              </div>
              <div className="h-1.5 bg-surface-hi rounded-full overflow-hidden">
                <div className="h-full bg-brand transition-all" style={{ width: `${(progress.done / (progress.total || 1)) * 100}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {['csv', 'json'].map(format => (
                <button
                  key={format}
                  onClick={() => downloadReport(runId, format)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content"
                >
                  <Download size={11} /> {format.toUpperCase()}
                </button>
              ))}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {answered && (
                  <div className="flex rounded overflow-hidden [&>button+button]:border-l-0">
                    {VIEWS.map(([key, label]) => (
                      <button key={key} onClick={() => setView(key)} className={controlClass(shown === key)}>{label}</button>
                    ))}
                  </div>
                )}
                <div className="flex rounded overflow-hidden [&>button+button]:border-l-0">
                  <button onClick={() => expand(true)} className={controlClass(false)}>Expand all</button>
                  <button onClick={() => expand(false)} className={controlClass(false)}>Collapse all</button>
                </div>
              </div>
            </div>
            {shown === 'list' && (
              <div className="space-y-2">
                {run.responses.map(r => <Response key={r.job_id} response={r} action={action} signal={signal} />)}
              </div>
            )}
            {shown === 'tabs' && <TabsView responses={run.responses} />}
            {shown === 'diff' && <DiffView responses={run.responses} commands={runCommands(run)} signal={signal} />}
          </div>
        )}
      </aside>
    </>
  )
}
