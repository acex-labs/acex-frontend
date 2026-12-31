import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createAiSkill, updateAiSkill } from '../../api/aiSkills'
import { Modal } from '../aiAgents/AgentFormModal'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from '../aiAgents/agent'
import { FormError } from '../ui/ApiError'
import { DESCRIPTION_HINT, DESCRIPTION_MAX, NAME_HINT, nameValid } from './skill'

function Field({ label, hint, aside, children }) {
  return (
    <div className="mb-3">
      <div className="flex items-baseline justify-between mb-1">
        <label className="block text-[11px] text-subtle">{label}</label>
        {aside}
      </div>
      {children}
      {hint && <p className="mt-1 text-[10px] text-subtle">{hint}</p>}
    </div>
  )
}

// Write a skill, or change one: its name, the description an AI sees, and the instructions it reads when it loads
// the skill. Whom it is assigned to is set on the skill's card.
export default function SkillFormModal({ skill, onClose, onSaved }) {
  const editing = skill != null
  const [form, setForm] = useState({
    name: skill?.name ?? '',
    description: skill?.description ?? '',
    instructions: skill?.instructions ?? '',
  })
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))
  const save = useMutation({
    mutationFn: () => {
      const body = { name: form.name.trim(), description: form.description.trim(), instructions: form.instructions }
      return editing ? updateAiSkill(skill.id, body) : createAiSkill(body)
    },
    onSuccess: onSaved,
  })
  const name = form.name.trim()
  const badName = name !== '' && !nameValid(name)
  const valid = name && !badName && form.description.trim() && form.description.length <= DESCRIPTION_MAX

  return (
    <Modal
      title={editing ? `Change ${skill.name}` : 'Write a skill'}
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={BTN_CLS}>Cancel</button>
          <button onClick={() => save.mutate()} disabled={!valid || save.isPending} className={PRIMARY_CLS}>
            {save.isPending ? 'Saving…' : editing ? 'Save' : 'Add'}
          </button>
        </>
      }
    >
      <Field label="Name" hint={badName ? undefined : NAME_HINT}>
        <input value={form.name} onChange={set('name')} autoFocus={!editing} placeholder="uplink-check" className={`${INPUT_CLS} font-mono`} />
        {badName && <p className="mt-1 text-[10px] text-bad-ink">{NAME_HINT}</p>}
      </Field>
      <Field
        label="Description"
        hint={DESCRIPTION_HINT}
        aside={<span className={`text-[10px] tabular-nums ${form.description.length > DESCRIPTION_MAX ? 'text-bad-ink' : 'text-subtle'}`}>{form.description.length} / {DESCRIPTION_MAX}</span>}
      >
        <textarea
          value={form.description}
          onChange={set('description')}
          rows={2}
          placeholder="How to check the uplinks of a site. Use it when asked whether a site's uplinks are healthy."
          className={`${INPUT_CLS} resize-y`}
        />
      </Field>
      <Field label="Instructions" hint="Markdown: what the AI reads and follows when it loads the skill.">
        <textarea
          value={form.instructions}
          onChange={set('instructions')}
          rows={14}
          spellCheck={false}
          placeholder={'# Uplink check\n\n1. List the site\'s nodes with their roles.\n2. …'}
          className={`${INPUT_CLS} resize-y font-mono leading-relaxed`}
        />
      </Field>
      <FormError error={save.error} fallback="The skill could not be saved." className="text-[11px] text-bad-ink" />
    </Modal>
  )
}
