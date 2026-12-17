import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Download, X } from 'lucide-react'
import { downloadReport, fetchRun, rollbackRun } from '../../api/operations'
import JobStateBadge from '../jobs/JobStateBadge'
import FailureNote from '../jobs/FailureNote'
import { JOB_FAILURES } from '../nodes/nodeStatus'
import { formatDuration, formatTime } from '../jobs/jobs'
import { PatchChanges, PatchText, Unrendered } from './PatchParts'
import { FINISHED, orderError, rollbackNodes, runDuration, runProgress, runSummary } from './runs'
import ActionResult from './ActionResult'
import { actionOfRun, actionSummary, useActions } from './actions'

// What one node answered to raw commands: each command and its masked output.
function CommandOutputs({ outputs }) {
  return outputs.map((o, i) => (
    <div key={i} className="border-t border-edge">
      <div className="px-3 py-1 text-[11px] font-mono text-brand bg-surface-hi">$ {o.command}</div>
      <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-content">{o.output || ' '}</pre>
    </div>
  ))
}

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
  irreversible: { label: 'Not sent: a rollback was asked for, but this push changes something a rollback could not undo', className: 'text-amber-400' },
  failed: { label: 'The push failed partway and was not rolled back: the node may be partly configured', className: 'text-red-400' },
  rolled_back: { label: 'The push failed and was rolled back: the node is as it was before it', className: 'text-amber-400' },
  rollback_incomplete: { label: 'The rollback is incomplete: the node may differ from before the run', className: 'text-red-400' },
}

// A rollback that did not fail is a rollback run's: it puts the node back as it was before the run it rolls back.
const ROLLBACK_RUN = {
  rolled_back: { label: 'Rolled back: the node reads as it did before the run', className: 'text-green-400' },
  rollback_incomplete: { label: 'Rolled back, but the node does not read as it did before the run', className: 'text-amber-400' },
}

// How a push that failed, or a rollback, ended, in short, for the row.
const ROLLBACKS = { failed: 'not rolled back', rolled_back: 'rolled back', rollback_incomplete: 'rollback incomplete' }

// What the list under an outcome holds, where it is not simply what still differs.
const HEADINGS = {
  rolled_back: 'Still differs from before the run',
  rollback_incomplete: 'Still differs from before the run',
  irreversible: 'A rollback could not undo',
}

// How a node reads against before a push that was not fully rolled back, as diff lines.
function DiffText({ diff }) {
  return (
    <div className="border-t border-edge">
      <div className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-widest text-subtle">
        As last read, against before the run
      </div>
      <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all">
        {diff.split('\n').map((line, i) => (
          <span key={i} className={`block ${line.startsWith('+') ? 'text-green-400' : line.startsWith('-') ? 'text-red-400' : 'text-subtle'}`}>
            {line || ' '}
          </span>
        ))}
      </pre>
    </div>
  )
}

// A rendered patch, or what an apply did: its outcome, what was sent and answered, and what still differs.
function PatchResult({ result, failed }) {
  const outcome = (!failed && ROLLBACK_RUN[result.outcome]) || OUTCOMES[result.outcome]
  return (
    <div className="border-t border-edge">
      {outcome && <div className={`px-3 py-1.5 text-[11px] ${outcome.className}`}>{outcome.label}</div>}
      {result.patch && <PatchText patch={result.patch} />}
      {result.output && <pre className="px-3 py-2 text-[11px] font-mono whitespace-pre-wrap break-all text-subtle border-t border-edge">{result.output}</pre>}
      {result.diff && <DiffText diff={result.diff} />}
      {result.changes?.length > 0 && (
        <div className="border-t border-edge">
          {outcome && (
            <div className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-widest text-subtle">
              {HEADINGS[result.outcome] ?? 'Still differs'}
            </div>
          )}
          <PatchChanges changes={result.changes} />
        </div>
      )}
      {result.unrendered?.length > 0 && <Unrendered changes={result.unrendered} rollback={!!outcome && result.outcome in ROLLBACKS && result.outcome !== 'failed'} />}
    </div>
  )
}

const isPatch = result => !!result && ('patch_hash' in result || 'outcome' in result)

// A node's answer in one line, for its collapsed row: the error, how many commands answered, what a patch changes
// and how its apply went, or an action's answer.
function responseSummary(response, action) {
  if (response.error) {
    const said = JOB_FAILURES[response.error_category]?.label ?? response.error.split('\n')[0]
    const rollback = ROLLBACKS[response.result?.outcome]
    return rollback ? `${said} · ${rollback}` : said
  }
  const result = response.result
  if (!result) return null
  if (result.outputs) return `${result.outputs.length} command${result.outputs.length === 1 ? '' : 's'}`
  if ('outcome' in result) return result.outcome === 'irreversible' ? 'not sent: no rollback possible' : ROLLBACKS[result.outcome] ?? result.outcome
  if ('patch_hash' in result) return result.in_sync ? 'in sync' : `${result.changes.length} change${result.changes.length === 1 ? '' : 's'}`
  return actionSummary(result, action)
}

// One node's response: a row with its outcome in short, opening to the full output. `action` is the action the
// run ran, if it ran one.
function Response({ response, action }) {
  const [open, setOpen] = useState(false)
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
      {open && isPatch(response.result) && <PatchResult result={response.result} failed={!!response.error} />}
    </div>
  )
}

// A run's details: progress while it runs, then every node's response; the report downloads as CSV or JSON.
export default function RunDrawer({ runId, onClose, onRollback }) {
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
  const [rollbackError, setRollbackError] = useState(null)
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
  const took = run?.finished_at ? `Took ${formatDuration(runDuration(run))}`
    : running ? `Running for ${formatDuration(runDuration(run, now))}` : null

  // An apply run that is done can be rolled back: a plan is made, to be reviewed and applied where the run was opened.
  const rollable = onRollback && run?.type.endsWith('.patch.apply') && FINISHED.includes(run.state) ? rollbackNodes(run) : null
  const rollBack = async () => {
    setRollbackError(null)
    try {
      const plan = await rollbackRun(runId, rollable)
      onRollback(plan.id)
    } catch (err) {
      setRollbackError(orderError(err))
    }
  }

  return (
    <>
      <div className="absolute inset-0 z-20 bg-black/20" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 z-30 w-full max-w-xl bg-surface border-l border-edge shadow-2xl overflow-auto">
        <div className="px-4 py-3 border-b border-edge flex items-center gap-2">
          <h2 className="text-sm font-semibold text-content">Run {runId}</h2>
          {run && <JobStateBadge state={run.state} />}
          <button onClick={onClose} className="ml-auto text-subtle hover:text-content"><X size={14} /></button>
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
            <div className="flex gap-2">
              {['csv', 'json'].map(format => (
                <button
                  key={format}
                  onClick={() => downloadReport(runId, format)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content"
                >
                  <Download size={11} /> {format.toUpperCase()}
                </button>
              ))}
            </div>
            {rollable && (
              <div className="space-y-1.5">
                <button
                  onClick={rollBack}
                  disabled={rollable.length === 0}
                  title="Plan putting each node back as it was before this run, within what the run touched. Nothing is sent until you apply the plan."
                  className="px-3 py-1.5 text-xs font-semibold rounded border border-edge text-content hover:bg-surface-hi disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Roll back this run{rollable.length > 0 && ` on ${rollable.length} node${rollable.length === 1 ? '' : 's'}`}
                </button>
                <div className="text-[11px] text-subtle">
                  {rollable.length === 0
                    ? 'Nothing was pushed that a rollback could put back.'
                    : 'Makes a plan to review first. A secret the run changed cannot be put back.'}
                </div>
                {rollbackError && <div className="text-xs text-red-400">{rollbackError}</div>}
              </div>
            )}
            <div className="space-y-2">
              {run.responses.map(r => <Response key={r.job_id} response={r} action={action} />)}
            </div>
          </div>
        )}
      </aside>
    </>
  )
}
