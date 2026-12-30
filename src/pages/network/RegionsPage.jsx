import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import {
  createAvailabilityZone, deleteAvailabilityZone, fetchAllSites, fetchAvailabilityZones, fetchInventorySummary,
  fetchRegions, updateAvailabilityZone,
} from '../../api/inventory'
import PageHeader from '../../components/ui/PageHeader'
import { FormError } from '../../components/ui/ApiError'
import SiteMap from '../../components/map/SiteMap'
import RegionFormModal from '../../components/regions/RegionFormModal'

const INPUT_CLS = 'w-full bg-surface-hi border border-edge rounded px-2 py-1 text-[11px] text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors'
const ICON_BTN = 'p-0.5 rounded text-subtle hover:text-content transition-colors disabled:opacity-40 disabled:hover:text-subtle'
const TILE = 'w-56 rounded border px-2.5 py-2 cursor-pointer transition-colors'

// What can be picked to see its sites: a region, a zone, a region's sites in no zone, or the sites placed nowhere.
const NOWHERE = { kind: 'nowhere' }

function Counts({ sites, nodes }) {
  return (
    <span className="text-[10px] tabular-nums text-subtle">
      {sites} {sites === 1 ? 'site' : 'sites'} · {nodes} {nodes === 1 ? 'node' : 'nodes'}
    </span>
  )
}

// A zone's name and display name, to add one or change one; a zone changed can also move to another region.
function ZoneForm({ zone, region, regions, onDone }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState({
    name: zone?.name ?? '', display_name: zone?.display_name ?? '', region: zone?.region ?? region,
  })
  const save = useMutation({
    mutationFn: () => {
      const body = { name: draft.name.trim(), display_name: draft.display_name.trim() || null, region: draft.region }
      return zone ? updateAvailabilityZone(zone.id, body) : createAvailabilityZone(body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['availability-zones'] })
      queryClient.invalidateQueries({ queryKey: ['inventory', 'summary'] })
      queryClient.invalidateQueries({ queryKey: ['all-sites'] })
      onDone()
    },
  })
  const ready = draft.name.trim() && !save.isPending

  return (
    <div className="w-56 rounded border border-brand/40 bg-surface p-2 space-y-1.5">
      <input
        autoFocus
        value={draft.name}
        onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
        onKeyDown={e => { if (e.key === 'Enter' && ready) save.mutate(); if (e.key === 'Escape') onDone() }}
        placeholder="Name, such as sto-dc1"
        className={`${INPUT_CLS} font-mono`}
      />
      <input
        value={draft.display_name}
        onChange={e => setDraft(d => ({ ...d, display_name: e.target.value }))}
        onKeyDown={e => { if (e.key === 'Enter' && ready) save.mutate(); if (e.key === 'Escape') onDone() }}
        placeholder="Display name (optional)"
        className={INPUT_CLS}
      />
      {zone && (
        <select value={draft.region} onChange={e => setDraft(d => ({ ...d, region: e.target.value }))} className={INPUT_CLS}>
          {regions.map(r => <option key={r.name} value={r.name}>In {r.display_name || r.name}</option>)}
        </select>
      )}
      <FormError error={save.error} fallback="The zone could not be saved." className="text-[10px] text-bad-ink" />
      <div className="flex justify-end gap-1">
        <button onClick={onDone} className={ICON_BTN} title="Cancel"><X size={13} /></button>
        <button onClick={() => save.mutate()} disabled={!ready} className={ICON_BTN} title="Save"><Check size={13} /></button>
      </div>
    </div>
  )
}

// A zone in its region's card: how much is placed in it; picked to see its sites, changed or deleted in place.
function ZoneTile({ zone, counts, picked, onPick, onEdit }) {
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteAvailabilityZone(zone.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['availability-zones'] })
      queryClient.invalidateQueries({ queryKey: ['inventory', 'summary'] })
    },
  })
  const inUse = counts.sites > 0

  return (
    <div onClick={onPick} className={`group ${TILE} ${picked ? 'border-brand bg-brand/10' : 'border-edge bg-surface-hi hover:border-brand/40'}`}>
      <div className="flex items-center gap-1">
        <span className="flex-1 truncate text-[12px] font-medium text-content">{zone.display_name || zone.name}</span>
        <span className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
          <button onClick={onEdit} className={ICON_BTN} title="Change the zone"><Pencil size={11} /></button>
          <button
            onClick={() => remove.mutate()}
            disabled={inUse || remove.isPending}
            className={ICON_BTN}
            title={inUse ? `Has ${counts.sites} ${counts.sites === 1 ? 'site' : 'sites'}; place them elsewhere first` : 'Delete the zone'}
          >
            <Trash2 size={11} />
          </button>
        </span>
      </div>
      <div className="truncate font-mono text-[10px] text-subtle">{zone.display_name ? zone.name : ' '}</div>
      <Counts {...counts} />
      <FormError error={remove.error} fallback="The zone could not be deleted." className="text-[10px] text-bad-ink" />
    </div>
  )
}

// The sites of what is picked, each a link to its page with its number of nodes.
function SiteChips({ sites, nodesAt, empty }) {
  if (!sites.length) return <p className="text-[11px] text-subtle">{empty}</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {sites.map(site => (
        <Link
          key={site.id ?? site.name}
          to={`/network/sites/${site.id}`}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] bg-surface-hi border border-edge text-content hover:border-brand/40 transition-colors"
        >
          {site.display_name || site.name}
          <span className="tabular-nums text-subtle">{nodesAt.get(site.name) ?? 0}</span>
        </Link>
      ))}
    </div>
  )
}

// A region: its zones as tiles, built and changed in place, its sites in no zone, and the sites of what is picked in it.
function RegionCard({ region, zones, regions, places, nodesAt, pick, onPick, onEdit }) {
  const [form, setForm] = useState(null) // 'new', or the name of the zone being changed
  const direct = places.sitesOf({ kind: 'direct', name: region.name })
  const own = { kind: 'region', name: region.name, region: region.name }
  const directPick = { kind: 'direct', name: region.name, region: region.name }

  return (
    <section className="rounded-md border border-edge bg-surface">
      <header
        onClick={() => onPick(own)}
        className={`flex items-center gap-2 px-4 py-2.5 border-b border-edge cursor-pointer rounded-t-md transition-colors ${Places.same(pick, own) ? 'bg-brand/10' : 'hover:bg-surface-hi'}`}
      >
        <Link
          to={`/network/regions/${region.id}`}
          onClick={e => e.stopPropagation()}
          title="Open the region"
          className="text-[13px] font-semibold text-heading hover:text-brand"
        >
          {region.display_name || region.name}
        </Link>
        {region.display_name && <span className="font-mono text-[10px] text-subtle">{region.name}</span>}
        <span className="flex-1" />
        <span className="text-[10px] tabular-nums text-subtle">{zones.length} {zones.length === 1 ? 'zone' : 'zones'} ·</span>
        <Counts {...places.region(region.name)} />
        <button onClick={e => { e.stopPropagation(); onEdit(region) }} className={ICON_BTN} title="Change or delete the region">
          <Pencil size={12} />
        </button>
      </header>
      {region.description && <p className="px-4 pt-2 text-[11px] text-subtle">{region.description}</p>}

      <div className="flex flex-wrap items-stretch gap-2 p-3">
        {zones.map(zone => form === zone.name ? (
          <ZoneForm key={zone.name} zone={zone} region={region.name} regions={regions} onDone={() => setForm(null)} />
        ) : (
          <ZoneTile
            key={zone.name}
            zone={zone}
            counts={places.zone(zone.name)}
            picked={Places.same(pick, { kind: 'zone', name: zone.name })}
            onPick={() => onPick({ kind: 'zone', name: zone.name, region: region.name })}
            onEdit={() => setForm(zone.name)}
          />
        ))}
        {direct.length > 0 && (
          <div
            onClick={() => onPick(directPick)}
            className={`${TILE} border-dashed ${Places.same(pick, directPick) ? 'border-brand bg-brand/10' : 'border-edge hover:border-brand/40'}`}
          >
            <div className="text-[12px] text-content">{zones.length ? 'In the region, no zone' : 'In the region'}</div>
            <div className="text-[10px] text-subtle">&nbsp;</div>
            <Counts sites={direct.length} nodes={Places.nodesOf(direct, nodesAt)} />
          </div>
        )}
        {form === 'new' ? (
          <ZoneForm region={region.name} regions={regions} onDone={() => setForm(null)} />
        ) : (
          <button
            onClick={() => setForm('new')}
            className="flex w-32 items-center justify-center gap-1 rounded border border-dashed border-edge text-[11px] text-subtle hover:border-brand/40 hover:text-content transition-colors"
          >
            <Plus size={12} /> Zone
          </button>
        )}
      </div>

      {pick?.region === region.name && (
        <div className="border-t border-edge px-4 py-3">
          <SiteChips sites={places.sitesOf(pick)} nodesAt={nodesAt} empty="No sites are placed here yet." />
        </div>
      )}
    </section>
  )
}

// Where each site is placed and how much is in each region and zone, from the inventory summary.
class Places {
  constructor(inventory, sites) {
    this.sites = sites
    this.at = new Map((inventory?.per_site ?? []).map(s => [s.name, s]))
    this.regions = new Map((inventory?.per_region ?? []).map(r => [r.name, r]))
    this.zones = new Map((inventory?.per_availability_zone ?? []).map(z => [z.name, z]))
    // A backend from before the summary lists no placements; then nothing is said to be placed nowhere.
    this.known = this.at.size > 0
  }

  region(name) {
    return { sites: this.regions.get(name)?.sites ?? 0, nodes: this.regions.get(name)?.nodes ?? 0 }
  }

  zone(name) {
    return { sites: this.zones.get(name)?.sites ?? 0, nodes: this.zones.get(name)?.nodes ?? 0 }
  }

  sitesOf(pick) {
    return this.sites.filter(site => {
      const at = this.at.get(site.name)
      if (pick.kind === 'nowhere') return this.known && !at?.region
      if (pick.kind === 'region') return at?.region === pick.name
      if (pick.kind === 'zone') return at?.availability_zone === pick.name
      return at?.region === pick.name && !at?.availability_zone
    })
  }

  static same(a, b) {
    return a?.kind === b?.kind && a?.name === b?.name
  }

  static nodesOf(sites, nodesAt) {
    return sites.reduce((sum, site) => sum + (nodesAt.get(site.name) ?? 0), 0)
  }

  placed() {
    return this.sites.filter(site => this.at.get(site.name)?.region)
  }
}

/**
 * The structure sites are placed in: the regions as cards with their availability zones in them, built and changed
 * in place, and a map of the sites of what is picked. Where a site is placed is set on the site.
 */
export default function RegionsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [pick, setPick] = useState(null)
  const [modal, setModal] = useState(null) // {} to add a region, { region } to change or delete one

  const { data: regionData, isLoading } = useQuery({ queryKey: ['regions', 'all'], queryFn: () => fetchRegions({ limit: 1000 }) })
  const { data: zoneData } = useQuery({ queryKey: ['availability-zones'], queryFn: () => fetchAvailabilityZones({ limit: 1000 }) })
  const { data: inventory } = useQuery({ queryKey: ['inventory', 'summary'], queryFn: () => fetchInventorySummary(), staleTime: 60_000 })
  const { data: allSites = [] } = useQuery({ queryKey: ['all-sites'], queryFn: fetchAllSites })

  const regions = regionData?.items ?? []
  const zones = zoneData?.items ?? []
  const places = new Places(inventory, allSites)
  const nodesAt = new Map((inventory?.per_site ?? []).map(s => [s.name, s.nodes]))
  const nowhere = places.sitesOf(NOWHERE)
  const shown = pick ? places.sitesOf(pick) : places.placed()
  const toggle = p => setPick(prev => (Places.same(prev, p) ? null : p))

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['regions'] })
    queryClient.invalidateQueries({ queryKey: ['inventory', 'summary'] })
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Regions"
        description="Regions and the availability zones in them. Where a site is placed is set on the site."
        actions={
          <button
            onClick={() => setModal({})}
            className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 transition-colors"
          >
            <Plus size={12} />
            Add Region
          </button>
        }
      />
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 min-w-0 overflow-auto p-6 space-y-4">
          {isLoading && <p className="text-[11px] text-subtle">Loading…</p>}
          {!isLoading && regions.length === 0 && (
            <p className="text-[11px] text-subtle">No regions yet. Add one, then the availability zones in it.</p>
          )}
          {regions.map(region => (
            <RegionCard
              key={region.name}
              region={region}
              zones={zones.filter(z => z.region === region.name)}
              regions={regions}
              places={places}
              nodesAt={nodesAt}
              pick={pick}
              onPick={toggle}
              onEdit={r => setModal({ region: r })}
            />
          ))}
          {nowhere.length > 0 && (
            <section className="rounded-md border border-warn/40 bg-surface">
              <header
                onClick={() => toggle(NOWHERE)}
                className={`flex items-center gap-2 px-4 py-2.5 cursor-pointer rounded-md transition-colors ${Places.same(pick, NOWHERE) ? 'bg-warn/10' : 'hover:bg-surface-hi'}`}
              >
                <AlertTriangle size={13} className="text-warn-ink" />
                <span className="text-[13px] font-semibold text-heading">Not placed</span>
                <span className="text-[11px] text-subtle">sites in no region</span>
                <span className="flex-1" />
                <Counts sites={nowhere.length} nodes={Places.nodesOf(nowhere, nodesAt)} />
              </header>
              {Places.same(pick, NOWHERE) && (
                <div className="border-t border-edge px-4 py-3">
                  <SiteChips sites={nowhere} nodesAt={nodesAt} empty="None." />
                </div>
              )}
            </section>
          )}
        </div>
        <div className="hidden lg:block w-[40%] shrink-0 border-l border-edge">
          <SiteMap sites={shown} fit focus={shown} onSiteClick={site => navigate(`/network/sites/${site.id}`)} />
        </div>
      </div>
      {modal && <RegionFormModal region={modal.region} onClose={() => setModal(null)} onSuccess={refresh} />}
    </div>
  )
}
