import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Download, Pencil, Trash2, X } from 'lucide-react'
import { deleteAiSkill, downloadAiSkill, updateAiSkill } from '../../api/aiSkills'
import { AuditSummary } from '../ui/AuditFields'
import { FormError } from '../ui/ApiError'
import AgentAvatar from '../aiAgents/AgentAvatar'
import { Markdown } from '../aiAgents/TaskTranscript'
import { BTN_CLS, PRIMARY_CLS, READ_ONLY_HINT } from '../aiAgents/agent'
import { ALL_AI_HINT } from './skill'

export function AllAiBadge() {
  return <span title={ALL_AI_HINT} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-brand/10 text-brand">All AI</span>
}

function Heading({ title, children }) {
  return (
    <div className="flex items-center gap-2 mb-2 min-h-7">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">{title}</span>
      <div className="flex-1 h-px bg-edge" />
      {children}
    </div>
  )
}

const assignmentOf = (skill) => ({ all_ai: skill.all_ai, agent_ids: [...skill.agent_ids].sort((a, b) => a - b) })

// Who has the skill: every AI, or the agents it is assigned to, changed here and saved together.
function Assignment({ skill, agents, canWrite, onSaved }) {
  const [draft, setDraft] = useState(() => assignmentOf(skill))
  const save = useMutation({ mutationFn: () => updateAiSkill(skill.id, draft), onSuccess: onSaved })
  const dirty = JSON.stringify(draft) !== JSON.stringify(assignmentOf(skill))
  const toggle = (id) => setDraft(d => ({
    ...d,
    agent_ids: d.agent_ids.includes(id) ? d.agent_ids.filter(a => a !== id) : [...d.agent_ids, id].sort((a, b) => a - b),
  }))

  return (
    <div className="flex flex-col min-h-0">
      <Heading title="Who has it">
        {dirty && (
          <>
            <span className="text-[11px] text-warn-ink">Not saved</span>
            <button onClick={() => setDraft(assignmentOf(skill))} disabled={save.isPending} className={BTN_CLS}>Reset</button>
            <button onClick={() => save.mutate()} disabled={save.isPending} className={PRIMARY_CLS}>{save.isPending ? 'Saving…' : 'Save'}</button>
          </>
        )}
      </Heading>
      <label className="flex items-start gap-2 rounded border border-edge px-3 py-2 text-xs cursor-pointer mb-2">
        <input type="checkbox" checked={draft.all_ai} disabled={!canWrite} onChange={e => setDraft(d => ({ ...d, all_ai: e.target.checked }))} className="mt-0.5" />
        <span>
          <span className="text-content font-medium">All AI</span>
          <span className="block text-[11px] text-subtle">{ALL_AI_HINT}</span>
        </span>
      </label>
      <p className="text-[11px] text-subtle mb-1">
        {draft.all_ai ? 'Every agent has it while All AI is on; those picked keep it if it is turned off.' : 'Assigned to these agents:'}
      </p>
      <ul className="flex-1 min-h-0 max-h-72 overflow-auto rounded border border-edge divide-y divide-edge/60">
        {agents.map(agent => (
          <li key={agent.id}>
            <label className={`flex items-center gap-2 px-3 py-1.5 text-xs ${canWrite ? 'cursor-pointer' : ''}`}>
              <input type="checkbox" checked={draft.agent_ids.includes(agent.id)} disabled={!canWrite} onChange={() => toggle(agent.id)} />
              <AgentAvatar seed={agent.id} name={agent.name} size="sm" />
              <Link to={`/autopilot/agents/${agent.id}?tab=skills`} onClick={e => e.stopPropagation()} className="text-content hover:text-brand hover:underline truncate">{agent.name}</Link>
              {!agent.enabled && <span className="text-[10px] text-subtle">(disabled)</span>}
            </label>
          </li>
        ))}
        {agents.length === 0 && <li className="px-3 py-2 text-[11px] text-subtle">No AI agents yet.</li>}
      </ul>
      <FormError error={save.error} fallback="Whom the skill is assigned to could not be saved." className="mt-2 text-[11px] text-bad-ink" />
      {!canWrite && <p className="mt-2 text-[11px] text-subtle">Read only. {READ_ONLY_HINT}</p>}
    </div>
  )
}

// One skill: what an AI is told of it and what it reads when it loads it, beside who has it.
export default function SkillDetail({ skill, agents, canWrite, onEdit, onSaved, onDeleted, onClose }) {
  const [confirming, setConfirming] = useState(false)
  const remove = useMutation({ mutationFn: () => deleteAiSkill(skill.id), onSuccess: onDeleted })
  const download = useMutation({ mutationFn: () => downloadAiSkill(skill) })

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-start justify-between gap-3 px-6 py-3 border-b border-edge shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold font-mono text-content truncate">{skill.name}</h2>
            {skill.all_ai && <AllAiBadge />}
            <span className="text-[10px] text-subtle">revision {skill.revision}</span>
          </div>
          <p className="text-xs text-subtle mt-0.5 max-w-3xl">{skill.description}</p>
          <AuditSummary item={skill} className="mt-1" />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => download.mutate()} disabled={download.isPending} title="Download the skill as a SKILL.md" className={BTN_CLS}>
            <Download size={11} /> SKILL.md
          </button>
          {canWrite && (confirming ? (
            <>
              <span className="text-[11px] text-bad-ink">Delete {skill.name}?</span>
              <button onClick={() => remove.mutate()} disabled={remove.isPending} className="px-2 py-1 rounded text-[11px] bg-bad/20 text-bad-ink hover:bg-bad/30 disabled:opacity-40">
                {remove.isPending ? 'Deleting…' : 'Confirm'}
              </button>
              <button onClick={() => setConfirming(false)} className={BTN_CLS}>Cancel</button>
            </>
          ) : (
            <>
              <button onClick={onEdit} className={BTN_CLS}><Pencil size={11} /> Edit</button>
              <button onClick={() => setConfirming(true)} className={`${BTN_CLS} hover:text-bad-ink`}><Trash2 size={11} /> Delete</button>
            </>
          ))}
          <button onClick={onClose} title="Close" className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi ml-1"><X size={14} /></button>
        </div>
      </div>
      <FormError error={remove.error ?? download.error} fallback="That did not work." className="px-6 pt-2 text-[11px] text-bad-ink" />
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-6 px-6 py-4">
        <div className="flex flex-col min-h-0">
          <Heading title="Instructions" />
          <div className="flex-1 min-h-0 overflow-auto rounded border border-edge bg-surface px-4 py-3 text-xs text-content leading-relaxed">
            {skill.instructions.trim()
              ? <Markdown>{skill.instructions}</Markdown>
              : <p className="text-subtle">No instructions yet: an AI that loads the skill reads only its description.</p>}
          </div>
        </div>
        <Assignment key={`${skill.id}-${skill.updated_at}`} skill={skill} agents={agents} canWrite={canWrite} onSaved={onSaved} />
      </div>
    </div>
  )
}
