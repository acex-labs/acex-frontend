import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Pencil, Send, Trash2, X } from 'lucide-react'
import { deleteAiAgent } from '../../api/aiAgents'
import { AuditSummary } from '../ui/AuditFields'
import { FormError } from '../ui/ApiError'
import AgentAvatar from './AgentAvatar'
import { DestinationsTab, IdentityTab, ModelsTab, PersonaTab, SkillsTab, TasksTab } from './AgentTabs'
import { AGENT_TABS, BTN_CLS, READ_ONLY_HINT, identityStatus } from './agent'

function Badge({ cls, title, children }) {
  return <span title={title} className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${cls}`}>{children}</span>
}

export function EnabledBadge({ enabled }) {
  return enabled
    ? <Badge cls="bg-ok/10 text-ok-ink">Enabled</Badge>
    : <Badge cls="bg-surface-hi text-subtle border border-edge">Disabled</Badge>
}

export function IdentityBadge({ agent }) {
  const status = identityStatus(agent)
  return <Badge cls={status.cls} title={status.reason ?? undefined}>{status.label}</Badge>
}

// One agent: its name and state on top, and what it is made of and the tasks it was given on tabs.
export default function AgentDetail({
  agent, tab, onTab, canWrite, canRun, canReadTasks, selectedTask, onSelectTask, onAssign,
  onClose, onEdit, onSaved, onDeleted, onVerified,
}) {
  const [confirming, setConfirming] = useState(false)
  const remove = useMutation({ mutationFn: () => deleteAiAgent(agent.id), onSuccess: onDeleted })
  const props = { agent, canWrite, onSaved }
  const tabs = AGENT_TABS.filter(t => t.key !== 'tasks' || canReadTasks)

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-start justify-between gap-3 px-6 py-3 border-b border-edge shrink-0">
        <div className="min-w-0 flex items-start gap-3">
          <AgentAvatar seed={agent.id} name={agent.name} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-content truncate">{agent.name}</h2>
              <EnabledBadge enabled={agent.enabled} />
              <IdentityBadge agent={agent} />
            </div>
            {agent.description && <p className="text-xs text-subtle mt-0.5">{agent.description}</p>}
            <AuditSummary item={agent} className="mt-1" />
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canRun && (
            <button
              onClick={onAssign}
              disabled={!agent.enabled}
              title={agent.enabled ? 'Give the agent a task to work on now' : 'The agent is disabled.'}
              className={BTN_CLS}
            >
              <Send size={11} /> Assign task
            </button>
          )}
          {canWrite && (
            confirming ? (
              <>
                <span className="text-[11px] text-bad-ink">Delete {agent.name}?</span>
                <button
                  onClick={() => remove.mutate()}
                  disabled={remove.isPending}
                  className="px-2 py-1 rounded text-[11px] bg-bad/20 text-bad-ink hover:bg-bad/30 transition-colors disabled:opacity-40"
                >
                  {remove.isPending ? 'Deleting…' : 'Confirm'}
                </button>
                <button onClick={() => setConfirming(false)} className={BTN_CLS}>Cancel</button>
              </>
            ) : (
              <>
                <button onClick={onEdit} className={BTN_CLS}><Pencil size={11} /> Edit</button>
                <button onClick={() => setConfirming(true)} className={`${BTN_CLS} hover:text-bad-ink`}><Trash2 size={11} /> Delete</button>
              </>
            )
          )}
          {!canWrite && <span className="text-[11px] text-subtle" title={READ_ONLY_HINT}>Read only</span>}
          <button onClick={onClose} title="Close" className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors ml-1">
            <X size={14} />
          </button>
        </div>
      </div>
      <FormError error={remove.error} fallback="The agent could not be deleted." className="px-6 pt-2 text-[11px] text-bad-ink" />

      <div className="flex border-b border-edge px-4 shrink-0">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => onTab(key)}
            className={[
              'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
              tab === key ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 px-6 py-4 flex flex-col">
        {tab === 'persona' && <PersonaTab key={agent.id} {...props} />}
        {tab === 'models' && <ModelsTab key={agent.id} {...props} />}
        {tab === 'skills' && <SkillsTab key={agent.id} agent={agent} />}
        {tab === 'identity' && <IdentityTab key={agent.id} {...props} onVerified={onVerified} />}
        {tab === 'destinations' && <DestinationsTab key={agent.id} {...props} />}
        {tab === 'tasks' && canReadTasks && (
          <TasksTab key={agent.id} agent={agent} canRun={canRun} selectedTask={selectedTask} onSelectTask={onSelectTask} />
        )}
      </div>
    </div>
  )
}
