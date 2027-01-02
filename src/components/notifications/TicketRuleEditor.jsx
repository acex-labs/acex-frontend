import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchTicketRules, saveTicketRules } from '../../api/tickets'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from '../aiAgents/agent'
import { FormError } from '../ui/ApiError'
import { PRIORITIES } from '../tickets/ticket'

const QUERY_KEY = ['tickets', 'notification-rules']

const HAPPENINGS = [
  { key: 'created', label: 'A ticket is made' },
  { key: 'commented', label: 'A comment' },
  { key: 'status', label: 'A change of status' },
  { key: 'assigned', label: 'An assignment' },
  { key: 'repeated', label: 'A report that comes again' },
]

const DEFAULT_RULE = { created: true, commented: true, status: true, assigned: true, repeated: false, internal: false, min_priority: 'low' }

// What the rule of a destination is, without what only the response has.
const ruleOf = ({ destination_name: _name, ...rule }) => rule

// What a destination hears of the tickets: which happenings, from which priority up, and whether internal comments.
export default function TicketRuleEditor({ destination, canWrite }) {
  const queryClient = useQueryClient()
  const rules = useQuery({ queryKey: QUERY_KEY, queryFn: fetchTicketRules })
  const stored = rules.data?.find(r => r.destination_id === destination.id) ?? null
  const [draft, setDraft] = useState(null)
  useEffect(() => { setDraft(stored ? ruleOf(stored) : null) }, [stored])

  const save = useMutation({
    mutationFn: () => {
      const others = (rules.data ?? []).filter(r => r.destination_id !== destination.id).map(ruleOf)
      return saveTicketRules(draft ? [...others, { ...draft, destination_id: destination.id }] : others)
    },
    onSuccess: saved => queryClient.setQueryData(QUERY_KEY, saved),
  })
  const dirty = JSON.stringify(draft) !== JSON.stringify(stored ? ruleOf(stored) : null)
  const set = (key, value) => setDraft(d => ({ ...d, [key]: value }))

  if (rules.isLoading) return null
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs text-content">
          <input
            type="checkbox"
            checked={draft !== null}
            disabled={!canWrite}
            onChange={e => setDraft(e.target.checked ? { ...DEFAULT_RULE, destination_id: destination.id } : null)}
          />
          Tell it of tickets
        </label>
        {canWrite && dirty && (
          <div className="flex items-center gap-2">
            <button onClick={() => setDraft(stored ? ruleOf(stored) : null)} disabled={save.isPending} className={BTN_CLS}>Reset</button>
            <button onClick={() => save.mutate()} disabled={save.isPending} className={PRIMARY_CLS}>{save.isPending ? 'Saving…' : 'Save'}</button>
          </div>
        )}
      </div>
      {draft && (
        <div className="pl-6 space-y-2">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {HAPPENINGS.map(h => (
              <label key={h.key} className="flex items-center gap-1.5 text-[11px] text-subtle">
                <input type="checkbox" checked={draft[h.key]} disabled={!canWrite} onChange={e => set(h.key, e.target.checked)} />
                {h.label}
              </label>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-[11px] text-subtle">
              From priority
              <select value={draft.min_priority} disabled={!canWrite} onChange={e => set('min_priority', e.target.value)} className={`${INPUT_CLS} !w-28`}>
                {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-subtle" title="Only for the destinations of those who work the tickets, never a customer's">
              <input type="checkbox" checked={draft.internal} disabled={!canWrite} onChange={e => set('internal', e.target.checked)} />
              Internal comments too
            </label>
          </div>
        </div>
      )}
      <FormError error={rules.error ?? save.error} fallback="The ticket notifications could not be changed." className="text-[11px] text-bad-ink" />
    </div>
  )
}
