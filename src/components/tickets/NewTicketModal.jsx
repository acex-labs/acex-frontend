import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createTicket } from '../../api/tickets'
import { Modal } from '../aiAgents/AgentFormModal'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from '../aiAgents/agent'
import { FormError } from '../ui/ApiError'
import AssigneePicker from './AssigneePicker'
import { PRIORITIES, assigneeValue } from './ticket'

function Field({ label, hint, children }) {
  return (
    <div className="mb-3">
      <label className="block text-[11px] text-subtle mb-1">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[10px] text-subtle">{hint}</p>}
    </div>
  )
}

// Make a ticket, as the one signed in. `entities` are the nodes and sites it concerns, when made from one of them.
export default function NewTicketModal({ provider, entities = [], onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '', priority: 'normal', assignee: null })
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))
  const create = useMutation({
    mutationFn: () => createTicket({
      title: form.title.trim(),
      description: form.description,
      priority: form.priority,
      assignee: assigneeValue(form.assignee),
      entities,
    }),
    onSuccess: onCreated,
  })
  const canAssign = provider?.capabilities?.assignment ?? true

  return (
    <Modal
      title="New ticket"
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={BTN_CLS}>Cancel</button>
          <button onClick={() => create.mutate()} disabled={!form.title.trim() || create.isPending} className={PRIMARY_CLS}>
            {create.isPending ? 'Making…' : 'Make ticket'}
          </button>
        </>
      }
    >
      {provider && provider.name !== 'local' && (
        <p className="mb-3 text-[11px] text-subtle">It is made in {provider.label}, with you as the one who asked.</p>
      )}
      <Field label="Title">
        <input value={form.title} onChange={set('title')} autoFocus maxLength={200} placeholder="What is wrong, or what is needed" className={INPUT_CLS} />
      </Field>
      <Field label="Description" hint="Markdown.">
        <textarea value={form.description} onChange={set('description')} rows={8} className={`${INPUT_CLS} font-mono leading-relaxed resize-y`} />
      </Field>
      <div className="grid grid-cols-[10rem_1fr] gap-3">
        <Field label="Priority">
          <select value={form.priority} onChange={set('priority')} className={INPUT_CLS}>
            {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </Field>
        {canAssign && (
          <Field label="Assign to">
            <AssigneePicker value={form.assignee} onChange={assignee => setForm(f => ({ ...f, assignee }))} />
          </Field>
        )}
      </div>
      {entities.length > 0 && (
        <p className="text-[11px] text-subtle">Concerns {entities.map(e => `${e.kind} ${e.ref}`).join(', ')}.</p>
      )}
      <FormError error={create.error} fallback="The ticket could not be made." className="text-[11px] text-bad-ink" />
    </Modal>
  )
}
