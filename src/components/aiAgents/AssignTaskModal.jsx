import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { startAiRun } from '../../api/aiRuns'
import { FormError } from '../ui/ApiError'
import { Modal } from './AgentFormModal'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from './agent'

// Give an agent a task, in words, as one would ask a colleague. The agent works on it by itself and ends it with a
// report, which is shown here and sent nowhere. Without `agent`, the agent is picked among `agents`.
export default function AssignTaskModal({ agent, agents = [], onClose, onAssigned }) {
  const choices = agents.filter(a => a.enabled)
  const [agentId, setAgentId] = useState(agent?.id ?? choices[0]?.id ?? null)
  const [task, setTask] = useState('')
  const assign = useMutation({ mutationFn: () => startAiRun(agentId, task.trim()), onSuccess: onAssigned })
  const ready = agentId != null && task.trim() && !assign.isPending

  return (
    <Modal
      title={agent ? `Assign a task to ${agent.name}` : 'Assign a task'}
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={BTN_CLS}>Cancel</button>
          <button onClick={() => assign.mutate()} disabled={!ready} className={PRIMARY_CLS}>
            <Send size={11} /> {assign.isPending ? 'Assigning…' : 'Assign'}
          </button>
        </>
      }
    >
      {!agent && (
        <div className="mb-3">
          <label className="block text-[11px] text-subtle mb-1">Agent</label>
          {choices.length ? (
            <select value={agentId ?? ''} onChange={e => setAgentId(Number(e.target.value))} className={INPUT_CLS}>
              {choices.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          ) : (
            <p className="text-[11px] text-subtle">No agent is enabled.</p>
          )}
        </div>
      )}
      <label className="block text-[11px] text-subtle mb-1">Task</label>
      <textarea
        value={task}
        onChange={e => setTask(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) assign.mutate() }}
        autoFocus
        rows={6}
        placeholder="What the agent is to do, e.g. Check the compliance of the core switches in region North."
        className={`${INPUT_CLS} resize-y leading-relaxed`}
      />
      <p className="mt-2 text-[11px] text-subtle">
        The agent works on its own with the tools its identity allows, and ends with a report. The report is shown
        under Tasks and sent nowhere.
      </p>
      <FormError error={assign.error} fallback="The task could not be assigned." className="mt-2 text-[11px] text-bad-ink" />
    </Modal>
  )
}
