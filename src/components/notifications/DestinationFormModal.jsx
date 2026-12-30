import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createDestination, updateDestination } from '../../api/notifications'
import { Modal } from '../aiAgents/AgentFormModal'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from '../aiAgents/agent'
import { FormError } from '../ui/ApiError'
import { KINDS } from './notifications'

function Field({ label, hint, children }) {
  return (
    <div className="mb-3">
      <label className="block text-[11px] text-subtle mb-1">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[10px] text-subtle">{hint}</p>}
    </div>
  )
}

// Add a destination, or change one. Its URL and a webhook's secret are sent and never shown again: an existing one is
// replaced only when a new one is typed.
export default function DestinationFormModal({ destination, onClose, onSaved }) {
  const editing = destination != null
  const [form, setForm] = useState({
    name: destination?.name ?? '',
    kind: destination?.kind ?? 'teams',
    description: destination?.description ?? '',
    enabled: destination?.enabled ?? true,
    url: '',
    secret: '',
    clearSecret: false,
  })
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const kind = KINDS[form.kind]

  const save = useMutation({
    mutationFn: () => {
      const base = { name: form.name.trim(), description: form.description, enabled: form.enabled }
      if (!editing) {
        return createDestination({ ...base, kind: form.kind, url: form.url.trim(), ...(form.secret ? { secret: form.secret } : {}) })
      }
      return updateDestination(destination.id, {
        ...base,
        ...(form.url.trim() ? { url: form.url.trim() } : {}),
        ...(form.clearSecret ? { secret: '' } : form.secret ? { secret: form.secret } : {}),
      })
    },
    onSuccess: onSaved,
  })
  const valid = form.name.trim() && (editing || form.url.trim())

  return (
    <Modal
      title={editing ? `Change ${destination.name}` : 'Add a notification destination'}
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
      <Field label="Name">
        <input value={form.name} onChange={set('name')} autoFocus placeholder="NOC channel" className={INPUT_CLS} />
      </Field>
      <Field label="Kind" hint={kind?.hint}>
        <div className="flex gap-1.5">
          {Object.entries(KINDS).map(([key, k]) => (
            <button
              key={key}
              type="button"
              disabled={editing}
              onClick={() => setForm(f => ({ ...f, kind: key }))}
              className={[
                'flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors disabled:opacity-60',
                form.kind === key ? 'border-brand text-content bg-brand/5' : 'border-edge text-subtle hover:text-content',
              ].join(' ')}
            >
              <k.icon size={11} /> {k.label}
            </button>
          ))}
        </div>
      </Field>
      <Field
        label="URL"
        hint={editing ? `Stored encrypted and never shown${destination.host ? ` (posts to ${destination.host})` : ''}. Type a new one to replace it.` : 'Stored encrypted and never shown again.'}
      >
        <input
          type="password"
          autoComplete="off"
          value={form.url}
          onChange={set('url')}
          placeholder={editing ? 'Leave empty to keep the URL' : kind?.placeholder}
          className={`${INPUT_CLS} font-mono`}
        />
      </Field>
      {form.kind === 'webhook' && (
        <Field label="Signing secret" hint="Optional. Messages are signed with HMAC-SHA256 in the X-ACEX-Signature header.">
          <input
            type="password"
            autoComplete="new-password"
            value={form.secret}
            onChange={set('secret')}
            disabled={form.clearSecret}
            placeholder={editing && destination.signed ? 'Leave empty to keep the secret' : 'No signing'}
            className={INPUT_CLS}
          />
          {editing && destination.signed && (
            <label className="mt-1 flex items-center gap-1.5 text-[11px] text-subtle">
              <input type="checkbox" checked={form.clearSecret} onChange={set('clearSecret')} /> Stop signing
            </label>
          )}
        </Field>
      )}
      <Field label="Description">
        <input value={form.description} onChange={set('description')} className={INPUT_CLS} />
      </Field>
      <label className="flex items-center gap-1.5 text-[11px] text-content">
        <input type="checkbox" checked={form.enabled} onChange={set('enabled')} /> Enabled
      </label>
      <FormError error={save.error} fallback="The destination could not be saved." className="mt-3 text-[11px] text-bad-ink" />
    </Modal>
  )
}
