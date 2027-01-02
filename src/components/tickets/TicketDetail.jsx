import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Lock, X } from 'lucide-react'
import { commentTicket, fetchTicket, fetchTicketEvents, updateTicket } from '../../api/tickets'
import { formatDateTime } from '../../time/time'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from '../aiAgents/agent'
import { Markdown } from '../aiAgents/TaskTranscript'
import { FormError } from '../ui/ApiError'
import AssigneePicker from './AssigneePicker'
import { PRIORITIES, STATUSES, assigneeText, assigneeValue, entityLink, statusOf } from './ticket'

// What an event of the timeline says, after who did it.
function said(event) {
  switch (event.kind) {
    case 'created': return 'made the ticket'
    case 'comment': return event.visibility === 'internal' ? 'added an internal comment' : 'commented'
    case 'status': return `set the status to ${statusOf(event.new).label}`
    case 'priority': return `set the priority to ${event.new}`
    case 'assignment': return event.new ? `assigned it to ${event.new}` : 'unassigned it'
    case 'edited': return 'changed the title or description'
    default: return event.kind
  }
}

function Timeline({ events }) {
  return (
    <ol className="space-y-3">
      {events.map(event => (
        <li key={event.id} className="text-xs">
          <div className="flex items-baseline gap-2 text-[11px]">
            <span className="font-semibold text-content">{event.author.name}</span>
            {event.author.kind !== 'person' && <span className="text-subtle">({event.author.kind})</span>}
            <span className="text-subtle">{said(event)}</span>
            {event.visibility === 'internal' && <Lock size={10} className="text-warn-ink" title="Internal" />}
            <span className="ml-auto text-[10px] text-subtle tabular-nums">{formatDateTime(event.at, { seconds: false })}</span>
          </div>
          {event.text && (
            <div className={`mt-1 rounded border px-3 py-2 ${event.visibility === 'internal' ? 'border-warn/40 bg-warn/5' : 'border-edge bg-surface'}`}>
              <Markdown>{event.text}</Markdown>
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}

// One ticket: what it is about, its status, priority and assignee, the nodes it concerns, and its timeline to comment
// on. For anything more there is the ticket's page in the system that keeps it.
export default function TicketDetail({ id, provider, canWrite, onClose }) {
  const queryClient = useQueryClient()
  const capabilities = provider?.capabilities ?? {}
  const ticket = useQuery({ queryKey: ['tickets', 'ticket', id], queryFn: () => fetchTicket(id) })
  const events = useQuery({ queryKey: ['tickets', 'events', id], queryFn: () => fetchTicketEvents(id) })
  const [text, setText] = useState('')
  const [internal, setInternal] = useState(false)
  const [assignee, setAssignee] = useState(undefined) // undefined: not being changed

  const changed = (saved) => {
    queryClient.setQueryData(['tickets', 'ticket', id], saved)
    queryClient.invalidateQueries({ queryKey: ['tickets', 'events', id] })
    queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
  }
  const update = useMutation({ mutationFn: (body) => updateTicket(id, body), onSuccess: saved => { changed(saved); setAssignee(undefined) } })
  const comment = useMutation({
    mutationFn: () => commentTicket(id, text.trim(), internal ? 'internal' : 'public'),
    onSuccess: () => {
      setText('')
      setInternal(false)
      queryClient.invalidateQueries({ queryKey: ['tickets', 'events', id] })
      queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
    },
  })

  if (ticket.isLoading) return <p className="p-6 text-xs text-subtle animate-pulse">Loading…</p>
  if (ticket.error) return <div className="p-6"><FormError error={ticket.error} fallback="The ticket could not be loaded." className="text-xs text-bad-ink" /></div>
  const t = ticket.data

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-6 py-3 border-b border-edge shrink-0">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] text-subtle tabular-nums">#{t.id}{t.source ? ` · from ${t.source}` : ''}</p>
            <h2 className="text-sm font-semibold text-content break-words">{t.title}</h2>
            <p className="text-[11px] text-subtle">
              Asked by {t.requester.name} · {formatDateTime(t.created_at, { seconds: false })}
            </p>
          </div>
          {t.url && (
            <a href={t.url} target="_blank" rel="noreferrer" className={BTN_CLS}>
              <ExternalLink size={11} /> Open in {provider?.label ?? 'the ticket system'}
            </a>
          )}
          <button onClick={onClose} title="Close" className="p-1 text-subtle hover:text-content"><X size={14} /></button>
        </div>
        <div className="mt-3 grid grid-cols-[9rem_9rem_1fr] gap-3 items-end">
          <label className="text-[11px] text-subtle">Status
            <select value={t.status} disabled={!canWrite || update.isPending} onChange={e => update.mutate({ status: e.target.value })} className={`${INPUT_CLS} mt-1`}>
              {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-subtle">Priority
            <select value={t.priority} disabled={!canWrite || update.isPending} onChange={e => update.mutate({ priority: e.target.value })} className={`${INPUT_CLS} mt-1`}>
              {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
          <div className="text-[11px] text-subtle min-w-0">
            Assignee
            {assignee === undefined ? (
              <div className="mt-1 flex items-center gap-2 h-[30px]">
                <span className="text-xs text-content truncate">{assigneeText(t.assignee)}</span>
                {canWrite && capabilities.assignment !== false && (
                  <button onClick={() => setAssignee(t.assignee ? { kind: t.assignee.kind, ref: t.assignee.ref } : null)} className={BTN_CLS}>Change</button>
                )}
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 min-w-0"><AssigneePicker value={assignee} onChange={setAssignee} /></div>
                <button onClick={() => setAssignee(undefined)} className={BTN_CLS}>Cancel</button>
                <button onClick={() => update.mutate({ assignee: assigneeValue(assignee) })} disabled={update.isPending} className={PRIMARY_CLS}>Save</button>
              </div>
            )}
          </div>
        </div>
        {t.entities.length > 0 && (
          <p className="mt-2 text-[11px] text-subtle">
            Concerns{' '}
            {t.entities.map((e, i) => (
              <span key={`${e.kind}-${e.ref}`}>
                {i > 0 && ', '}
                <Link to={entityLink(e)} className="text-brand hover:underline">{e.kind} {e.ref}</Link>
              </span>
            ))}
          </p>
        )}
        <FormError error={update.error} fallback="The ticket could not be changed." className="mt-2 text-[11px] text-bad-ink" />
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-6 py-4 space-y-5">
        {t.description ? <div className="text-xs"><Markdown>{t.description}</Markdown></div> : <p className="text-[11px] text-subtle">No description.</p>}
        <div>
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-2">Timeline</h3>
          {events.isLoading && <p className="text-xs text-subtle animate-pulse">Loading…</p>}
          <FormError error={events.error} fallback="The timeline could not be loaded." className="text-[11px] text-bad-ink" />
          {events.data && <Timeline events={events.data} />}
        </div>
      </div>

      {canWrite && capabilities.comments !== false && (
        <div className="px-6 py-3 border-t border-edge shrink-0 space-y-2">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            rows={3}
            placeholder="Comment (Markdown)"
            className={`${INPUT_CLS} resize-none ${internal ? '!border-warn/50' : ''}`}
          />
          <div className="flex items-center justify-between gap-2">
            {capabilities.internal_comments ? (
              <label className="flex items-center gap-1.5 text-[11px] text-subtle">
                <input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} />
                Internal: not for the one who asked
              </label>
            ) : <span />}
            <button onClick={() => comment.mutate()} disabled={!text.trim() || comment.isPending} className={PRIMARY_CLS}>
              {comment.isPending ? 'Sending…' : 'Comment'}
            </button>
          </div>
          <FormError error={comment.error} fallback="The comment could not be added." className="text-[11px] text-bad-ink" />
        </div>
      )}
    </div>
  )
}
