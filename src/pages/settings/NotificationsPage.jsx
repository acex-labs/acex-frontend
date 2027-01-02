import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Send, Trash2, X } from 'lucide-react'
import { deleteDestination, fetchDeliveries, fetchDestinations, testDestination } from '../../api/notifications'
import { apiErrorMessage } from '../../api/apiError'
import { usePermissions } from '../../auth/usePermissions'
import PageHeader from '../../components/ui/PageHeader'
import { AuditSummary } from '../../components/ui/AuditFields'
import { FormError } from '../../components/ui/ApiError'
import { BTN_CLS, PRIMARY_CLS } from '../../components/aiAgents/agent'
import DeliveryList from '../../components/notifications/DeliveryList'
import DestinationFormModal from '../../components/notifications/DestinationFormModal'
import TicketRuleEditor from '../../components/notifications/TicketRuleEditor'
import { KINDS, READ_ONLY_HINT, WRITE_PERMISSION, isPending } from '../../components/notifications/notifications'

const BASE = '/settings/notifications'
const COLUMNS = ['Name', 'Kind', 'Posts to', 'Enabled']
// How often the deliveries of an open destination are read again while one is still going, in ms.
const PENDING_REFRESH = 3000

function Badge({ cls, children }) {
  return <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${cls}`}>{children}</span>
}

// One destination: what it is, a test, and the messages sent to it.
function DestinationDetail({ destination, canWrite, onEdit, onDeleted, onClose }) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const deliveries = useQuery({
    queryKey: ['notification-deliveries', { destinationId: destination.id }],
    queryFn: () => fetchDeliveries({ destinationId: destination.id }),
    refetchInterval: q => (q.state.data?.some(isPending) ? PENDING_REFRESH : false),
  })
  const test = useMutation({
    mutationFn: () => testDestination(destination.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-deliveries'] }),
  })
  const remove = useMutation({ mutationFn: () => deleteDestination(destination.id), onSuccess: onDeleted })
  const kind = KINDS[destination.kind]

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-start justify-between gap-3 px-6 py-3 border-b border-edge shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {kind && <kind.icon size={14} className="text-subtle" />}
            <h2 className="text-sm font-semibold text-content truncate">{destination.name}</h2>
            {!destination.enabled && <Badge cls="bg-surface-hi text-subtle border border-edge">Disabled</Badge>}
            {destination.signed && <Badge cls="bg-brand/10 text-brand">Signed</Badge>}
          </div>
          <p className="text-xs text-subtle mt-0.5">
            {kind?.label ?? destination.kind}{destination.host ? ` · posts to ${destination.host}` : ''}
            {destination.description ? ` · ${destination.description}` : ''}
          </p>
          <AuditSummary item={destination} className="mt-1" />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canWrite && (
            <button onClick={() => test.mutate()} disabled={test.isPending} title="Post a test message" className={BTN_CLS}>
              <Send size={11} /> {test.isPending ? 'Sending…' : 'Send test'}
            </button>
          )}
          {canWrite && (confirming ? (
            <>
              <span className="text-[11px] text-bad-ink">Delete {destination.name}?</span>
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
          {!canWrite && <span className="text-[11px] text-subtle" title={READ_ONLY_HINT}>Read only</span>}
          <button onClick={onClose} title="Close" className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi ml-1"><X size={14} /></button>
        </div>
      </div>
      <FormError error={test.error ?? remove.error} fallback="That did not work." className="px-6 pt-2 text-[11px] text-bad-ink" />
      <div className="flex-1 min-h-0 overflow-auto px-6 py-4 space-y-5">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-2">Tickets</div>
          <TicketRuleEditor destination={destination} canWrite={canWrite} />
        </div>
        <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-2">Sent here</div>
        {deliveries.error
          ? <p className="text-[11px] text-bad-ink">{apiErrorMessage(deliveries.error, 'The messages could not be loaded.')}</p>
          : <DeliveryList deliveries={deliveries.data ?? []} show="source" empty={deliveries.isLoading ? 'Loading…' : 'Nothing has been sent here yet.'} />}
        </div>
      </div>
    </div>
  )
}

// The notification destinations: all of them in a list that keeps its height, and the open one below it.
export default function NotificationsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { id } = useParams()
  const selectedId = id ? Number(id) : null
  const [modal, setModal] = useState(null) // 'create' | 'edit' | null
  const { can } = usePermissions()
  const canWrite = can(WRITE_PERMISSION)

  const { data: destinations = [], isLoading, error } = useQuery({ queryKey: ['notification-destinations'], queryFn: fetchDestinations })
  const selected = destinations.find(d => d.id === selectedId) ?? null
  const open = (destinationId) => navigate(destinationId == null ? BASE : `${BASE}/${destinationId}`)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notification-destinations'] })

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Notifications"
        description="Where ACE-X posts messages, such as the reports of AI agents and what happens to tickets: Teams and Slack channels, and webhooks"
        actions={canWrite && <button onClick={() => setModal('create')} className={PRIMARY_CLS}><Plus size={12} /> Add destination</button>}
      />
      <div className={selected ? 'h-48 shrink-0 overflow-auto border-b border-edge' : 'flex-1 min-h-0 overflow-auto'}>
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 bg-canvas z-10">
            <tr className="border-b border-edge">
              {COLUMNS.map(h => <th key={h} className="text-left text-[10px] font-semibold uppercase tracking-wider text-subtle px-4 py-2 first:pl-6">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {destinations.map(d => {
              const kind = KINDS[d.kind]
              return (
                <tr
                  key={d.id}
                  onClick={() => open(selectedId === d.id ? null : d.id)}
                  className={['border-b border-edge/50 cursor-pointer transition-colors', selectedId === d.id ? 'bg-brand/5' : 'hover:bg-surface-hi'].join(' ')}
                >
                  <td className="px-4 py-2 pl-6 text-content font-medium">{d.name}</td>
                  <td className="px-4 py-2 text-subtle"><span className="inline-flex items-center gap-1">{kind && <kind.icon size={11} />}{kind?.label ?? d.kind}</span></td>
                  <td className="px-4 py-2 text-subtle font-mono text-[11px]">{d.host ?? '—'}</td>
                  <td className="px-4 py-2">{d.enabled ? <Badge cls="bg-ok/10 text-ok-ink">Enabled</Badge> : <Badge cls="bg-surface-hi text-subtle border border-edge">Disabled</Badge>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {error && <p className="px-6 py-6 text-xs text-bad-ink">{apiErrorMessage(error, 'The destinations could not be loaded.')}</p>}
        {!isLoading && !error && destinations.length === 0 && (
          <p className="px-6 py-6 text-xs text-subtle">No destinations yet.{canWrite && ' Add a Teams or Slack channel, or a webhook, to have reports posted there.'}</p>
        )}
      </div>
      {selected && (
        <DestinationDetail
          key={selected.id}
          destination={selected}
          canWrite={canWrite}
          onEdit={() => setModal('edit')}
          onDeleted={() => { open(null); refresh() }}
          onClose={() => open(null)}
        />
      )}
      {modal && (
        <DestinationFormModal
          destination={modal === 'edit' ? selected : null}
          onClose={() => setModal(null)}
          onSaved={saved => { setModal(null); refresh(); if (modal === 'create') open(saved.id) }}
        />
      )}
    </div>
  )
}
