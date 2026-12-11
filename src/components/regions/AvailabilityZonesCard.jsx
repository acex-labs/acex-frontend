import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { createAvailabilityZone, deleteAvailabilityZone, fetchAvailabilityZones } from '../../api/inventory'
import { LastChanged } from '../ui/AuditFields'
import { hasAudit } from '../ui/audit'

const INPUT_CLS = 'w-full bg-surface-hi border border-edge rounded px-2.5 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors'

// The availability zones of a region: parts of it, such as data centres, that its sites can be placed in. A zone with
// sites cannot be deleted; move them first.
export default function AvailabilityZonesCard({ region }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ name: '', display_name: '' })
  const [refusal, setRefusal] = useState(null)

  const sitesIn = zone => region.sites.filter(s => s.availability_zone === zone).length

  // The region carries its zones without who made and changed them; the list of zones does. It is the list the site
  // pickers read, so it is usually in the cache already.
  const { data: zoneData } = useQuery({
    queryKey: ['availability-zones'],
    queryFn: () => fetchAvailabilityZones({ limit: 1000 }),
  })
  const audited = Object.fromEntries((zoneData?.items ?? []).map(z => [z.id, z]))

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['region', String(region.id)] })
    queryClient.invalidateQueries({ queryKey: ['availability-zones'] })
  }

  const create = useMutation({
    mutationFn: () => createAvailabilityZone({
      name: draft.name.trim(),
      display_name: draft.display_name.trim() || null,
      region: region.name,
    }),
    onSuccess: () => {
      invalidate()
      setDraft({ name: '', display_name: '' })
      setAdding(false)
    },
  })

  const remove = useMutation({
    mutationFn: zone => deleteAvailabilityZone(zone.id),
    onSuccess: () => { setRefusal(null); invalidate() },
    onError: (_, zone) => setRefusal(`${zone.display_name || zone.name} still has sites; move them first.`),
  })

  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden">
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Availability zones</h3>
        <button
          onClick={() => { setAdding(a => !a); create.reset() }}
          className="flex items-center gap-1 text-[10px] text-subtle hover:text-content transition-colors"
        >
          <Plus size={10} />
          Add
        </button>
      </div>

      {adding && (
        <div className="border-b border-edge px-3 py-2 space-y-1.5">
          <input
            value={draft.name}
            onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
            placeholder="Name, e.g. sto-dc1"
            autoFocus
            className={INPUT_CLS}
          />
          <input
            value={draft.display_name}
            onChange={e => setDraft(d => ({ ...d, display_name: e.target.value }))}
            placeholder="Display name"
            className={INPUT_CLS}
          />
          {create.isError && <p className="text-[11px] text-red-400">Failed to add the zone; is the name taken?</p>}
          <div className="flex justify-end">
            <button
              onClick={() => create.mutate()}
              disabled={!draft.name.trim() || create.isPending}
              className="px-2.5 py-1 rounded text-[11px] bg-brand text-white font-semibold disabled:opacity-40 transition-opacity"
            >
              {create.isPending ? 'Adding…' : 'Add zone'}
            </button>
          </div>
        </div>
      )}

      <div className="px-4 py-1">
        {region.availability_zones.length === 0 && !adding ? (
          <div className="py-2.5 text-xs text-subtle">
            No availability zones. Sites are placed directly in the region.
          </div>
        ) : (
          region.availability_zones.map(zone => (
            <div key={zone.id} className="flex items-center gap-2 py-1.5 group">
              <Link
                to={`/network/sites?availability_zone=${encodeURIComponent(zone.name)}`}
                className="text-xs text-content hover:text-brand transition-colors flex-1 truncate"
              >
                {zone.display_name || zone.name}
                {zone.display_name && zone.display_name !== zone.name && (
                  <span className="ml-2 text-[10px] text-subtle font-mono">{zone.name}</span>
                )}
              </Link>
              {hasAudit(audited[zone.id]) && (
                <span className="text-[10px] text-subtle whitespace-nowrap">Updated <LastChanged item={audited[zone.id]} /></span>
              )}
              <span className="text-[10px] text-subtle tabular-nums">{sitesIn(zone.name)} sites</span>
              <button
                onClick={() => remove.mutate(zone)}
                disabled={remove.isPending}
                title="Delete zone"
                className="opacity-0 group-hover:opacity-100 p-0.5 text-subtle hover:text-red-400 transition-all shrink-0 disabled:opacity-30"
              >
                <X size={11} />
              </button>
            </div>
          ))
        )}
        {refusal && <p className="pb-2 text-[11px] text-red-400">{refusal}</p>}
      </div>
    </div>
  )
}
