import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { fetchAiAgents } from '../../api/aiAgents'
import { usePermissions } from '../../auth/usePermissions'
import PageHeader from '../../components/ui/PageHeader'
import AssignTaskModal from '../../components/aiAgents/AssignTaskModal'
import TaskBrowser from '../../components/aiAgents/TaskBrowser'
import { INPUT_CLS, PRIMARY_CLS } from '../../components/aiAgents/agent'
import { RUN_PERMISSION, TASK_STATES } from '../../components/aiAgents/tasks'

const BASE = '/autopilot/tasks'

// Every agent's tasks, the latest first, and the open one next to them. The open task is in the address,
// /autopilot/tasks/<id>, and the filters too: ?agent=<id>&state=failed
export default function TasksPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const [assigning, setAssigning] = useState(false)
  const { can } = usePermissions()
  const canRun = can(RUN_PERMISSION)

  const agentId = params.get('agent') ? Number(params.get('agent')) : null
  const state = TASK_STATES[params.get('state')] ? params.get('state') : null
  const { data: agents = [] } = useQuery({ queryKey: ['ai-agents'], queryFn: fetchAiAgents, retry: false })

  const filter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value == null || value === '') next.delete(key)
    else next.set(key, value)
    setParams(next)
  }
  const open = (taskId) => navigate({ pathname: taskId == null ? BASE : `${BASE}/${taskId}`, search: params.toString() })

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Tasks"
        description="What the AI agents were given to do, and what they reported"
        actions={canRun && (
          <button onClick={() => setAssigning(true)} className={PRIMARY_CLS}>
            <Send size={12} /> Assign task
          </button>
        )}
      />
      <div className="flex items-center gap-2 px-6 py-2 border-b border-edge shrink-0">
        <select value={agentId ?? ''} onChange={e => filter('agent', e.target.value)} className={`${INPUT_CLS} w-48`}>
          <option value="">All agents</option>
          {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select value={state ?? ''} onChange={e => filter('state', e.target.value)} className={`${INPUT_CLS} w-40`}>
          <option value="">All states</option>
          {Object.entries(TASK_STATES).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
        </select>
      </div>
      <div className="flex-1 min-h-0 flex flex-col px-6 py-4">
        <TaskBrowser
          agentId={agentId}
          state={state}
          selectedId={id ? Number(id) : null}
          onSelect={open}
          canRun={canRun}
          empty={agentId != null || state ? 'No task matches.' : 'No agent has been given a task yet.'}
        />
      </div>

      {assigning && (
        <AssignTaskModal
          agent={agents.find(a => a.id === agentId && a.enabled)}
          agents={agents}
          onClose={() => setAssigning(false)}
          onAssigned={task => {
            setAssigning(false)
            queryClient.invalidateQueries({ queryKey: ['ai-runs'] })
            open(task.id)
          }}
        />
      )}
    </div>
  )
}
