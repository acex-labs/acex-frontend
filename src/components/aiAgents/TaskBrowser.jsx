import { useQuery } from '@tanstack/react-query'
import { ListChecks } from 'lucide-react'
import { fetchAiRuns } from '../../api/aiRuns'
import { apiErrorMessage } from '../../api/apiError'
import { Age } from '../config/ConfigSync'
import TaskDetail, { SeverityBadge, StateBadge } from './TaskDetail'
import { LIVE_REFRESH, duration, isLive } from './tasks'

// Tasks, the latest first, in a list that keeps its width and scrolls, and the open one next to it. `agentId` keeps
// the list to one agent's; without it each task names its agent.
export default function TaskBrowser({ agentId, state, selectedId, onSelect, canRun, empty }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['ai-runs', { agentId, state }],
    queryFn: () => fetchAiRuns({ agentId, state }),
    refetchInterval: q => (q.state.data?.items.some(isLive) ? LIVE_REFRESH : false),
  })
  const tasks = data?.items ?? []
  const showAgent = agentId == null

  return (
    <div className="flex-1 min-h-0 flex border border-edge rounded overflow-hidden">
      <div className="w-80 shrink-0 border-r border-edge flex flex-col min-h-0">
        <div className="px-3 py-1.5 border-b border-edge text-[10px] text-subtle shrink-0">
          {data ? `${tasks.length < data.total ? `Latest ${tasks.length} of ` : ''}${data.total} task${data.total !== 1 ? 's' : ''}` : ' '}
        </div>
        <ul className="flex-1 min-h-0 overflow-auto">
          {isLoading && Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="px-3 py-2 border-b border-edge/50"><div className="h-3 w-40 bg-surface-hi rounded animate-pulse" /></li>
          ))}
          {tasks.map(task => (
            <li key={task.id}>
              <button
                onClick={() => onSelect(selectedId === task.id ? null : task.id)}
                className={[
                  'w-full text-left px-3 py-2 border-b border-edge/50 transition-colors',
                  selectedId === task.id ? 'bg-brand/5' : 'hover:bg-surface-hi',
                ].join(' ')}
              >
                <div className="text-xs text-content truncate" title={task.task}>{task.task}</div>
                {task.summary && <div className="mt-0.5 text-[11px] text-subtle line-clamp-2" title={task.summary}>{task.summary}</div>}
                <div className="mt-1 flex items-center gap-1.5 text-[10px] text-subtle min-w-0">
                  <StateBadge state={task.state} />
                  <SeverityBadge severity={task.severity} />
                  {showAgent && <span className="truncate text-content">{task.agent_name}</span>}
                  <span className="ml-auto shrink-0 tabular-nums"><Age iso={task.created_at} /> · {duration(task.started_at ?? task.created_at, task.finished_at)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
        {error && <p className="px-3 py-3 text-[11px] text-bad-ink">{apiErrorMessage(error, 'The tasks could not be loaded.')}</p>}
        {!isLoading && !error && tasks.length === 0 && <div className="px-3 py-4 text-[11px] text-subtle">{empty}</div>}
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        {selectedId != null ? (
          <TaskDetail key={selectedId} id={selectedId} canRun={canRun} showAgent={showAgent} onClose={() => onSelect(null)} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center px-6">
            <ListChecks size={20} className="text-subtle" />
            <p className="text-[11px] text-subtle max-w-xs">Pick a task to see its report and how the agent worked on it.</p>
          </div>
        )}
      </div>
    </div>
  )
}
