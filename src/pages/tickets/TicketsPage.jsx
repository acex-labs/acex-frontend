import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { fetchTicketProvider, fetchTickets } from '../../api/tickets'
import { usePermissions } from '../../auth/usePermissions'
import { formatDateTime } from '../../time/time'
import PageHeader from '../../components/ui/PageHeader'
import { FormError } from '../../components/ui/ApiError'
import { PRIMARY_CLS } from '../../components/aiAgents/agent'
import NewTicketModal from '../../components/tickets/NewTicketModal'
import TicketDetail from '../../components/tickets/TicketDetail'
import { VIEWS, WRITE_PERMISSION, assigneeText, priorityOf, statusOf } from '../../components/tickets/ticket'

const BASE = '/tickets'
const VIEW_KEY = 'acex.tickets.view'

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) || 'assigned'
  } catch {
    return 'assigned'
  }
}

function keepView(view) {
  try {
    localStorage.setItem(VIEW_KEY, view)
  } catch {
    // Only a convenience: the next visit starts on the first list.
  }
}

// One ticket in the list: its title, status, priority and assignee.
function TicketRow({ ticket, selected, onClick }) {
  const status = statusOf(ticket.status)
  const priority = priorityOf(ticket.priority)
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-2.5 border-b border-edge/60 transition-colors ${selected ? 'bg-brand/5' : 'hover:bg-surface-hi'}`}
    >
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-subtle tabular-nums shrink-0">#{ticket.id}</span>
        <span className="text-xs text-content truncate flex-1">{ticket.title}</span>
        <span className={`px-1.5 py-0.5 rounded text-[10px] shrink-0 ${status.cls}`}>{status.label}</span>
      </div>
      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-subtle">
        <span className={priority.cls}>{priority.label}</span>
        <span>·</span>
        <span className="truncate">{assigneeText(ticket.assignee)}</span>
        {ticket.source && <><span>·</span><span>{ticket.source}</span></>}
        <span className="ml-auto tabular-nums shrink-0">{formatDateTime(ticket.updated_at, { seconds: false })}</span>
      </div>
    </button>
  )
}

// The tickets as the provider shows them to the one signed in: a list on the left, the open ticket on the right. A
// light view: for anything more, a ticket opens in the system that keeps it. The open ticket is in the address.
export default function TicketsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { id } = useParams()
  const { can } = usePermissions()
  const canWrite = can(WRITE_PERMISSION)
  const [view, setView] = useState(readView)
  const [creating, setCreating] = useState(false)

  const provider = useQuery({ queryKey: ['tickets', 'provider'], queryFn: fetchTicketProvider, staleTime: 300_000 })
  const list = useInfiniteQuery({
    queryKey: ['tickets', 'list', view],
    queryFn: ({ pageParam }) => fetchTickets({ view, cursor: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  })
  const tickets = list.data?.pages.flatMap(page => page.items) ?? []
  const open = (ticketId) => navigate(ticketId == null ? BASE : `${BASE}/${encodeURIComponent(ticketId)}`)
  const choose = (key) => { setView(key); keepView(key) }
  const label = provider.data?.label

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Tickets"
        description={label && provider.data.name !== 'local' ? `Kept in ${label}. Open a ticket there for anything more.` : 'Problems and requests, made by people, alerts and agents'}
        actions={canWrite && (
          <button onClick={() => setCreating(true)} className={PRIMARY_CLS}><Plus size={12} /> New ticket</button>
        )}
      />
      <div className="flex-1 min-h-0 flex">
        <div className="w-[26rem] shrink-0 border-r border-edge flex flex-col">
          <div className="flex gap-1 px-3 py-2 border-b border-edge shrink-0">
            {VIEWS.map(v => (
              <button
                key={v.key}
                onClick={() => choose(v.key)}
                className={`px-2 py-1 rounded text-[11px] transition-colors ${view === v.key ? 'bg-brand/10 text-brand font-semibold' : 'text-subtle hover:text-content'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-auto">
            {list.isLoading && <p className="p-4 text-xs text-subtle animate-pulse">Loading…</p>}
            <FormError error={list.error} fallback="The tickets could not be loaded." className="p-4 text-xs text-bad-ink" />
            {tickets.map(t => (
              <TicketRow key={t.id} ticket={t} selected={t.id === id} onClick={() => open(t.id === id ? null : t.id)} />
            ))}
            {!list.isLoading && !list.error && tickets.length === 0 && (
              <p className="p-4 text-xs text-subtle">No tickets here.</p>
            )}
            {list.hasNextPage && (
              <button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage} className="w-full py-2 text-[11px] text-brand hover:underline">
                {list.isFetchingNextPage ? 'Loading…' : 'Show more'}
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          {id ? (
            <TicketDetail key={id} id={id} provider={provider.data} canWrite={canWrite} onClose={() => open(null)} />
          ) : (
            <p className="p-6 text-xs text-subtle">Choose a ticket to read its timeline.</p>
          )}
        </div>
      </div>
      {creating && (
        <NewTicketModal
          provider={provider.data}
          onClose={() => setCreating(false)}
          onCreated={ticket => {
            setCreating(false)
            queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
            open(ticket.id)
          }}
        />
      )}
    </div>
  )
}
