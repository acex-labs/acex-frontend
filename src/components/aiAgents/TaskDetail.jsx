import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Square, X } from 'lucide-react'
import { cancelAiRun, fetchAiRun } from '../../api/aiRuns'
import { apiErrorMessage } from '../../api/apiError'
import { FormError } from '../ui/ApiError'
import { Age } from '../config/ConfigSync'
import { BTN_CLS } from './agent'
import TaskTranscript, { Markdown } from './TaskTranscript'
import { ASSIGN_HINT, LIVE_REFRESH, SEVERITIES, TASK_STATES, compact, costText, duration, isLive, tokensOf } from './tasks'

export function Badge({ cls, title, children }) {
  return <span title={title} className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${cls}`}>{children}</span>
}

export function StateBadge({ state }) {
  const s = TASK_STATES[state] ?? { label: state, cls: 'bg-surface-hi text-subtle' }
  return <Badge cls={s.cls}>{s.label}</Badge>
}

export function SeverityBadge({ severity }) {
  if (!severity) return null
  const s = SEVERITIES[severity] ?? { label: severity, cls: 'bg-surface-hi text-subtle' }
  return <Badge cls={s.cls}>{s.label}</Badge>
}

function Used({ label, used, limit, children }) {
  return (
    <span className="whitespace-nowrap">
      <span className="text-subtle">{label}</span>{' '}
      <span className="text-content tabular-nums">{children ?? used}</span>
      {limit != null && <span className="text-subtle tabular-nums"> / {limit}</span>}
    </span>
  )
}

function NodeLink({ id }) {
  return <Link to={`/network/nodes/${id}`} className="font-mono text-brand hover:underline">node {id}</Link>
}

// The report the agent ended with: what it found, worst first, with the nodes each finding concerns.
function Report({ report }) {
  return (
    <div className="rounded border border-edge">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-edge">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">Report</span>
        <SeverityBadge severity={report.severity} />
        <span className="text-[11px] text-subtle">{report.findings.length ? `${report.findings.length} finding${report.findings.length !== 1 ? 's' : ''}` : 'Nothing to report'}</span>
      </div>
      <div className="px-3 py-2 text-xs text-content"><Markdown>{report.summary}</Markdown></div>
      {report.findings.length > 0 && (
        <ul className="border-t border-edge divide-y divide-edge">
          {report.findings.map((finding, n) => (
            <li key={n} className="px-3 py-2 space-y-1">
              <div className="flex items-start gap-2">
                <SeverityBadge severity={finding.severity} />
                <span className="text-xs font-medium text-content">{finding.title}</span>
              </div>
              {finding.detail && <div className="text-[11px] text-subtle"><Markdown>{finding.detail}</Markdown></div>}
              {finding.nodes.length > 0 && (
                <div className="flex flex-wrap gap-x-2 text-[11px]">{finding.nodes.map(id => <NodeLink key={id} id={id} />)}</div>
              )}
              {finding.suggested_action && (
                <p className="text-[11px]"><span className="text-subtle">Suggested: </span><span className="text-content">{finding.suggested_action}</span></p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// The nodes, sites and regions the agent asked about.
function Entities({ entities }) {
  if (!entities.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className="text-subtle">Looked at</span>
      {entities.map(e => (
        <span key={`${e.kind}:${e.ref}`} className="px-1.5 py-0.5 rounded bg-surface-hi border border-edge">
          {e.kind === 'node' && /^\d+$/.test(e.ref) ? <NodeLink id={e.ref} /> : <span className="text-content">{e.kind} {e.ref}</span>}
        </span>
      ))}
    </div>
  )
}

// One task: how it stands and what it used, its report, and its transcript as the agent works.
export default function TaskDetail({ id, canRun, showAgent, onClose }) {
  const queryClient = useQueryClient()
  const { data: task, isLoading, error } = useQuery({
    queryKey: ['ai-run', id],
    queryFn: () => fetchAiRun(id),
    refetchInterval: q => (isLive(q.state.data) ? LIVE_REFRESH : false),
  })
  const cancel = useMutation({
    mutationFn: () => cancelAiRun(id),
    onSuccess: run => {
      queryClient.setQueryData(['ai-run', id], run)
      queryClient.invalidateQueries({ queryKey: ['ai-runs'] })
    },
  })

  if (isLoading) return <p className="px-4 py-4 text-xs text-subtle">Loading…</p>
  if (error) return <p className="px-4 py-4 text-xs text-bad-ink">{apiErrorMessage(error, `Task ${id} could not be loaded.`)}</p>

  const live = isLive(task)
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="px-4 py-2.5 border-b border-edge shrink-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <StateBadge state={task.state} />
            <SeverityBadge severity={task.severity} />
            <span className="text-xs font-medium text-content truncate" title={task.task}>{task.task}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {live && (
              <button
                onClick={() => cancel.mutate()}
                disabled={!canRun || cancel.isPending}
                title={canRun ? 'Stop the task between its steps' : ASSIGN_HINT}
                className={`${BTN_CLS} hover:text-bad-ink`}
              >
                <Square size={10} /> {cancel.isPending ? 'Cancelling…' : 'Cancel'}
              </button>
            )}
            {onClose && (
              <button onClick={onClose} title="Close" className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors">
                <X size={14} />
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
          {showAgent && (
            <span>
              <span className="text-subtle">Agent</span>{' '}
              {task.agent_id != null
                ? <Link to={`/autopilot/agents/${task.agent_id}`} className="text-brand hover:underline">{task.agent_name}</Link>
                : <span className="text-content">{task.agent_name}</span>}
            </span>
          )}
          <span><span className="text-subtle">By</span> <span className="text-content">{task.started_by}</span> <span className="text-subtle">·</span> <Age iso={task.created_at} /></span>
          <Used label="Took">{duration(task.started_at ?? task.created_at, task.finished_at)}</Used>
          <Used label="Rounds" used={task.rounds} limit={task.max_rounds} />
          <Used label="Tokens" used={compact(tokensOf(task))} limit={task.max_tokens != null ? compact(task.max_tokens) : null} />
          {costText(task) && <Used label="Cost">{costText(task)}</Used>}
          {task.model && <Used label="Model"><span className="font-mono">{task.model}</span></Used>}
          <span className="text-subtle">persona revision {task.revision}</span>
        </div>
        <FormError error={cancel.error} fallback="The task could not be cancelled." className="text-[11px] text-bad-ink" />
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-3 space-y-3">
        <div className="rounded border border-edge px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">Task</div>
          <p className="text-xs text-content whitespace-pre-wrap">{task.task}</p>
        </div>
        {task.error && <p className="text-[11px] text-bad-ink">{TASK_STATES[task.state]?.label ?? task.state}: {task.error}</p>}
        {task.report && <Report report={task.report} />}
        <Entities entities={task.entities ?? []} />
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">Transcript</span>
            <div className="flex-1 h-px bg-edge" />
          </div>
          <TaskTranscript key={task.id} task={task} />
        </div>
      </div>
    </div>
  )
}
