import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Square, X } from 'lucide-react'
import { cancelAiRun, fetchAiRun } from '../../api/aiRuns'
import { apiErrorMessage } from '../../api/apiError'
import { FormError } from '../ui/ApiError'
import { Age } from '../config/ConfigSync'
import { BTN_CLS } from './agent'
import TaskResult from './TaskResult'
import TaskTranscript from './TaskTranscript'
import { isPending } from '../notifications/notifications'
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

const TABS = [
  { key: 'result', label: 'Result' },
  { key: 'transcript', label: 'Transcript' },
]

// One task: what it was, how it stands and what it used on top; below, what came of it (Result) and how the agent
// worked on it (Transcript). The transcript shows while the agent works, the result once it is done, unless a tab was
// picked.
export default function TaskDetail({ id, canRun, showAgent, onClose }) {
  const queryClient = useQueryClient()
  const [chosen, setChosen] = useState(null)
  const { data: task, isLoading, error } = useQuery({
    queryKey: ['ai-run', id],
    queryFn: () => fetchAiRun(id),
    // While it works, and while its report is still on its way to a destination.
    refetchInterval: q => (isLive(q.state.data) || q.state.data?.deliveries?.some(isPending) ? LIVE_REFRESH : false),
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
  const tab = chosen ?? (live ? 'transcript' : 'result')
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="px-4 pt-2.5 border-b border-edge shrink-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex items-start gap-2">
            <div className="flex items-center gap-1 shrink-0 mt-px">
              <StateBadge state={task.state} />
              <SeverityBadge severity={task.severity} />
            </div>
            <p className="text-xs text-content whitespace-pre-wrap line-clamp-3" title={task.task}>{task.task}</p>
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
        <div className="flex -mb-px">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setChosen(key)}
              className={[
                'px-3 py-1.5 text-xs border-b-2 transition-colors',
                tab === key ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {tab === 'result'
          ? <TaskResult task={task} onTranscript={() => setChosen('transcript')} />
          : <TaskTranscript key={task.id} task={task} />}
      </div>
    </div>
  )
}
