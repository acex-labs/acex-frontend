import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { fetchAiAgents } from '../../api/aiAgents'
import { apiErrorMessage } from '../../api/apiError'
import { usePermissions } from '../../auth/usePermissions'
import PageHeader from '../../components/ui/PageHeader'
import AgentDetail, { EnabledBadge, IdentityBadge } from '../../components/aiAgents/AgentDetail'
import AgentAvatar from '../../components/aiAgents/AgentAvatar'
import AgentFormModal from '../../components/aiAgents/AgentFormModal'
import AssignTaskModal from '../../components/aiAgents/AssignTaskModal'
import { READ_PERMISSION, RUN_PERMISSION } from '../../components/aiAgents/tasks'
import { AGENT_TABS, PRIMARY_CLS, WRITE_PERMISSION, chainText, chainTitle, identityStatus } from '../../components/aiAgents/agent'

const BASE = '/autopilot/agents'
const COLUMNS = ['Name', 'Description', 'Enabled', 'Models', 'Identity']

// The AI agents: all of them in a list that keeps its height, and the one that is open below it. The open agent and
// its tab are in the address: /autopilot/agents/<id>?tab=identity, and the open task: ?tab=tasks&task=<id>
export default function AiAgentsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = AGENT_TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : 'persona'
  const selectedId = id ? Number(id) : null
  const selectedTask = params.get('task') ? Number(params.get('task')) : null
  const [modal, setModal] = useState(null) // 'create' | 'edit' | 'assign' | null

  const { can } = usePermissions()
  const canWrite = can(WRITE_PERMISSION)
  const canRun = can(RUN_PERMISSION)
  const canReadTasks = can(READ_PERMISSION)

  const { data: agents = [], isLoading, error } = useQuery({ queryKey: ['ai-agents'], queryFn: fetchAiAgents })
  const selected = agents.find(a => a.id === selectedId) ?? null

  const open = (agentId) => navigate(agentId == null ? BASE : `${BASE}/${agentId}${tab === 'persona' ? '' : `?tab=${tab}`}`)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['ai-agents'] })
  const saved = (agent) => {
    queryClient.setQueryData(['ai-agents'], (old = []) =>
      old.some(a => a.id === agent.id) ? old.map(a => (a.id === agent.id ? agent : a)) : [...old, agent])
    refresh()
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="AI agents"
        description={`${agents.length ? `${agents.length} agent${agents.length !== 1 ? 's' : ''} · ` : ''}Each with its own persona, models and identity`}
        actions={canWrite && (
          <button onClick={() => setModal('create')} className={PRIMARY_CLS}>
            <Plus size={12} /> Add agent
          </button>
        )}
      />

      <div className={selectedId != null ? 'h-48 shrink-0 overflow-auto border-b border-edge' : 'flex-1 min-h-0 overflow-auto'}>
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 bg-canvas z-10">
            <tr className="border-b border-edge">
              {COLUMNS.map(h => (
                <th key={h} className="text-left text-[10px] font-semibold uppercase tracking-wider text-subtle px-4 py-2 first:pl-6">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? Array.from({ length: 3 }, (_, i) => (
                  <tr key={i} className="border-b border-edge/50">
                    {COLUMNS.map(h => (
                      <td key={h} className="px-4 py-2 first:pl-6"><div className="h-3 w-16 bg-surface-hi rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              : agents.map(agent => {
                  const identity = identityStatus(agent)
                  return (
                    <tr
                      key={agent.id}
                      onClick={() => open(selectedId === agent.id ? null : agent.id)}
                      className={[
                        'border-b border-edge/50 cursor-pointer transition-colors',
                        selectedId === agent.id ? 'bg-brand/5' : 'hover:bg-surface-hi',
                      ].join(' ')}
                    >
                      <td className="px-4 py-2 pl-6 text-content font-medium whitespace-nowrap">
                        <span className="inline-flex items-center gap-2"><AgentAvatar seed={agent.id} name={agent.name} size="sm" />{agent.name}</span>
                      </td>
                      <td className="px-4 py-2 text-subtle max-w-0 w-[30%]"><div className="truncate" title={agent.description}>{agent.description || '—'}</div></td>
                      <td className="px-4 py-2"><EnabledBadge enabled={agent.enabled} /></td>
                      <td className="px-4 py-2 max-w-0 w-[25%]">
                        <div className={`truncate ${agent.models?.length ? 'font-mono text-[11px] text-content' : 'text-subtle'}`} title={chainTitle(agent.models)}>
                          {chainText(agent.models)}
                        </div>
                      </td>
                      <td className="px-4 py-2 max-w-0 w-[25%]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <IdentityBadge agent={agent} />
                          {identity.reason && <span className="truncate text-[11px] text-bad-ink" title={identity.reason}>{identity.reason}</span>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
          </tbody>
        </table>
        {error && <p className="px-6 py-6 text-xs text-bad-ink">{apiErrorMessage(error, 'The agents could not be loaded.')}</p>}
        {!isLoading && !error && agents.length === 0 && (
          <p className="px-6 py-6 text-xs text-subtle">
            No AI agents yet.{canWrite && ' Add one: a persona, the models it runs on and an OAuth client of its own.'}
          </p>
        )}
      </div>

      {selected && (
        <AgentDetail
          agent={selected}
          tab={tab}
          onTab={key => setParams(key === 'persona' ? {} : { tab: key })}
          canWrite={canWrite}
          canRun={canRun}
          canReadTasks={canReadTasks}
          selectedTask={selectedTask}
          onSelectTask={task => setParams(task == null ? { tab: 'tasks' } : { tab: 'tasks', task: String(task) })}
          onAssign={() => setModal('assign')}
          onClose={() => open(null)}
          onEdit={() => setModal('edit')}
          onSaved={saved}
          onDeleted={() => {
            queryClient.setQueryData(['ai-agents'], (old = []) => old.filter(a => a.id !== selected.id))
            open(null)
            refresh()
          }}
          onVerified={refresh}
        />
      )}
      {selectedId != null && !selected && !isLoading && !error && (
        <p className="px-6 py-6 text-xs text-subtle">There is no AI agent {id}: it may have been deleted.</p>
      )}

      {modal === 'assign' && selected && (
        <AssignTaskModal
          agent={selected}
          onClose={() => setModal(null)}
          onAssigned={task => {
            setModal(null)
            queryClient.invalidateQueries({ queryKey: ['ai-runs'] })
            navigate(`${BASE}/${selected.id}?tab=tasks&task=${task.id}`)
          }}
        />
      )}
      {(modal === 'create' || modal === 'edit') && (
        <AgentFormModal
          agent={modal === 'edit' ? selected : null}
          onClose={() => setModal(null)}
          onSaved={agent => { saved(agent); if (modal === 'create') navigate(`${BASE}/${agent.id}`) }}
        />
      )}
    </div>
  )
}
