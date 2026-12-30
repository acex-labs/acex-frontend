import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { createAiAgent, updateAiAgent } from '../../api/aiAgents'
import FormField from '../ui/FormField'
import { FieldError, FormError } from '../ui/ApiError'
import { ChainEditor, LimitsFields } from './ModelChainEditor'
import {
  BTN_CLS, INPUT_CLS, LIMITS, PRIMARY_CLS,
  chainComplete, cleanChain, limitValid, limitValue, limitsForm,
} from './agent'

const FIELDS = ['name', 'description', 'client_id', 'client_secret', 'system_prompt', 'models', ...LIMITS.map(l => l.key)]

export function Modal({ title, wide, onClose, footer, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`bg-canvas border border-edge rounded-lg shadow-xl w-full ${wide ? 'max-w-2xl' : 'max-w-md'} mx-4 flex flex-col max-h-[90vh]`}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-edge shrink-0">
          <h2 className="text-sm font-semibold text-content">{title}</h2>
          <button onClick={onClose} className="text-subtle hover:text-content transition-colors">
            <X size={14} />
          </button>
        </div>
        <div className="p-4 overflow-auto flex-1">{children}</div>
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-edge shrink-0">{footer}</div>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">{title}</span>
        <div className="flex-1 h-px bg-edge" />
      </div>
      {children}
    </div>
  )
}

// A new agent, or the name, description and state of `agent`. The persona, models and identity of an existing agent
// are changed on their tabs.
export default function AgentFormModal({ agent, onClose, onSaved }) {
  const editing = Boolean(agent)
  const [form, setForm] = useState({
    name: agent?.name ?? '',
    description: agent?.description ?? '',
    enabled: agent?.enabled ?? true,
    client_id: '',
    client_secret: '',
    system_prompt: '',
  })
  const [levels, setLevels] = useState([])
  const [limits, setLimits] = useState(limitsForm(null))
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }))

  const mutation = useMutation({
    mutationFn: () => {
      const general = { name: form.name.trim(), description: form.description.trim(), enabled: form.enabled }
      if (editing) return updateAiAgent(agent.id, general)
      return createAiAgent({
        ...general,
        client_id: form.client_id.trim(),
        client_secret: form.client_secret,
        system_prompt: form.system_prompt,
        models: cleanChain(levels),
        ...Object.fromEntries(LIMITS.map(({ key }) => [key, limitValue(limits[key])])),
      })
    },
    onSuccess: saved => { onSaved(saved); onClose() },
  })

  const canSave = form.name.trim() && (editing || (
    form.client_id.trim() && form.client_secret &&
    chainComplete(cleanChain(levels)) &&
    LIMITS.every(({ key }) => limitValid(limits[key]))
  ))
  const error = mutation.error

  return (
    <Modal
      title={editing ? `Edit ${agent.name}` : 'Add AI agent'}
      wide={!editing}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={BTN_CLS}>Cancel</button>
          <button onClick={() => mutation.mutate()} disabled={!canSave || mutation.isPending} className={PRIMARY_CLS}>
            {mutation.isPending ? 'Saving…' : editing ? 'Save' : 'Add'}
          </button>
        </>
      }
    >
      <div className={editing ? '' : 'grid grid-cols-2 gap-x-3'}>
        <FormField label="Name" required error={<FieldError error={error} field="name" />}>
          <input type="text" value={form.name} onChange={e => set('name', e.target.value)} className={INPUT_CLS} autoFocus />
        </FormField>
        <FormField label="Description" error={<FieldError error={error} field="description" />}>
          <input type="text" value={form.description} onChange={e => set('description', e.target.value)} className={INPUT_CLS} />
        </FormField>
      </div>

      {!editing && (
        <>
          <Section title="Identity">
            <p className="-mt-1 mb-2 text-[10px] text-subtle">
              An OAuth client of its own at the identity provider (client credentials): the roles of the client decide what the agent may do in ACEX.
            </p>
            <div className="grid grid-cols-2 gap-x-3">
              <FormField label="Client ID" required error={<FieldError error={error} field="client_id" />}>
                <input
                  type="text"
                  value={form.client_id}
                  onChange={e => set('client_id', e.target.value)}
                  spellCheck={false}
                  className={`${INPUT_CLS} font-mono`}
                />
              </FormField>
              <FormField
                label="Client secret"
                required
                hint="Stored encrypted under Settings › Credentials; never shown again."
                error={<FieldError error={error} field="client_secret" />}
              >
                <input
                  type="password"
                  autoComplete="new-password"
                  value={form.client_secret}
                  onChange={e => set('client_secret', e.target.value)}
                  className={INPUT_CLS}
                />
              </FormField>
            </div>
          </Section>

          <Section title="Persona">
            <FormField label="System prompt" hint="Who the agent is and how it works. Can be written later." error={<FieldError error={error} field="system_prompt" />}>
              <textarea
                value={form.system_prompt}
                onChange={e => set('system_prompt', e.target.value)}
                rows={5}
                className={`${INPUT_CLS} font-mono resize-y`}
              />
            </FormField>
          </Section>

          <Section title="Models">
            <ChainEditor levels={levels} onChange={setLevels} />
            <FieldError error={error} field="models" />
          </Section>

          <Section title="Limits per run">
            <LimitsFields values={limits} onChange={setLimits} />
          </Section>
        </>
      )}

      <label className="mt-3 flex items-center gap-2 text-xs text-content">
        <input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} />
        Enabled
      </label>

      <FormError error={error} fallback="The agent could not be saved." fields={FIELDS} className="mt-3 text-[11px] text-bad-ink" />
    </Modal>
  )
}
