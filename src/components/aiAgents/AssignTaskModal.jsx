import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { startAiRun } from '../../api/aiRuns'
import { fetchDestinations } from '../../api/notifications'
import { KINDS } from '../notifications/notifications'
import { FormError } from '../ui/ApiError'
import { Modal } from './AgentFormModal'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from './agent'

// Give an agent a task, in words, as one would ask a colleague. The agent works on it by itself and ends it with a
// report, which goes to the agent's notification destinations or to those picked here. Without `agent`, the agent is
// picked among `agents`.
export default function AssignTaskModal({ agent, agents = [], onClose, onAssigned }) {
  const choices = agents.filter(a => a.enabled)
  const [agentId, setAgentId] = useState(agent?.id ?? choices[0]?.id ?? null)
  const [task, setTask] = useState('')
  // null: the agent's own destinations, each from its least severity; a Set: those picked, for every severity.
  const [picked, setPicked] = useState(null)
  const destinations = useQuery({ queryKey: ['notification-destinations'], queryFn: fetchDestinations, retry: false })
  const current = agent ?? agents.find(a => a.id === agentId)
  const agentsOwn = new Set((current?.destinations ?? []).map(d => d.destination_id))
  const isPicked = (id) => (picked ? picked.has(id) : agentsOwn.has(id))
  const toggle = (id) => {
    const next = new Set(picked ?? agentsOwn)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }
  const assign = useMutation({
    mutationFn: () => startAiRun(agentId, task.trim(), picked ? [...picked] : undefined),
    onSuccess: onAssigned,
  })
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
            <select value={agentId ?? ''} onChange={e => { setAgentId(Number(e.target.value)); setPicked(null) }} className={INPUT_CLS}>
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
        The agent works on its own with the tools its identity allows, and ends with a report, shown under Tasks.
      </p>
      {destinations.data?.length > 0 && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between">
            <label className="block text-[11px] text-subtle mb-1">Send the report to</label>
            {picked && <button onClick={() => setPicked(null)} className="text-[11px] text-brand hover:underline">Use the agent's</button>}
          </div>
          <ul className="max-h-36 overflow-auto rounded border border-edge divide-y divide-edge/60">
            {destinations.data.map(d => {
              const kind = KINDS[d.kind]
              return (
                <li key={d.id}>
                  <label className="flex items-center gap-2 px-2 py-1.5 text-xs cursor-pointer">
                    <input type="checkbox" checked={isPicked(d.id)} onChange={() => toggle(d.id)} disabled={!d.enabled} />
                    {kind && <kind.icon size={11} className="text-subtle" />}
                    <span className={d.enabled ? 'text-content' : 'text-subtle'}>{d.name}</span>
                    {!d.enabled && <span className="text-[10px] text-subtle">(disabled)</span>}
                  </label>
                </li>
              )
            })}
          </ul>
          <p className="mt-1 text-[10px] text-subtle">
            {picked
              ? 'The report goes to the destinations picked, whatever its severity.'
              : "The agent's destinations, each when the report is at least as severe as the agent says."}
          </p>
        </div>
      )}
      <FormError error={assign.error} fallback="The task could not be assigned." className="mt-2 text-[11px] text-bad-ink" />
    </Modal>
  )
}
