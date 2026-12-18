import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom'
import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

function useSiteInitialData(id) {
  const queryClient = useQueryClient()
  return () => {
    for (const [key, data] of queryClient.getQueriesData({ queryKey: ['sites'] })) {
      const found = data?.items?.find(s => String(s.id) === String(id))
      if (found) return found
    }
  }
}
import { ChevronLeft, ChevronRight, MapPin, Mail, Phone, Plus, X, Pencil, Check, Trash2, ExternalLink } from 'lucide-react'
import {
  fetchSite,
  updateSite,
  deleteSite,
  fetchNodes,
  fetchContactAssignments,
  fetchContacts,
  createContactAssignment,
  deleteContactAssignment,
} from '../../api/inventory'
import PlacementPicker from '../../components/sites/PlacementPicker'
import { fetchSiteCompliance } from '../../api/compliance'
import { usePageAiContext } from '../../context/AiContext'
import SiteMap from '../../components/map/SiteMap'
import { AuditFields } from '../../components/ui/AuditFields'
import { STATUSES, SEVERITY, describe } from '../../components/map/siteHealth'
import { toldNode } from '../../components/dashboard/networkHealth'
import { SiteCards, SiteNodes, SiteReachability, RecentChanges } from '../../components/sites/SiteReadouts'
import { useSiteHealth } from '../../hooks/useSiteHealth'
import { useSiteNodes, useHealthTrends } from '../../hooks/useNetworkHealth'
import { fetchGrafanaDashboards } from '../../api/observability'
import { GRAFANA_URL } from '../../config'
import SiteComplianceTab from './SiteComplianceTab'
import SiteTopologyTab from './SiteTopologyTab'

const TABS = [
  { key: 'overview',  label: 'Overview' },
  { key: 'details',   label: 'Details' },
  { key: 'compliance', label: 'Compliance' },
  { key: 'topology',   label: 'Topology' },
]

function buildSiteContext(site, nodeCount, live) {
  if (!site) return ''
  const rows = [
    `Name: ${site.name}`,
    site.display_name && site.display_name !== site.name ? `Display name: ${site.display_name}` : null,
    site.address ? `Address: ${site.address}` : null,
    site.city    ? `City: ${site.city}` : null,
    site.country ? `Country: ${site.country}` : null,
    site.latitude != null ? `Coordinates: ${site.latitude}, ${site.longitude}` : null,
    site.region            ? `Region: ${site.region}` : null,
    site.availability_zone ? `Availability zone: ${site.availability_zone}` : null,
    nodeCount != null    ? `Node instances: ${nodeCount}` : null,
    live?.state ? `State: ${STATUSES[live.state.status].label}${describe(live.state).length ? ` — ${describe(live.state).map(l => l.text).join(', ')}` : ''}` : null,
    ...(live?.nodes.nodes ?? []).filter(n => SEVERITY[n.status] >= SEVERITY.silent).map(n => `Node ${n.name}: ${toldNode(n)}`),
  ].filter(Boolean)
  return `Site:\n${rows.map(r => `  ${r}`).join('\n')}`
}

function Field({ label, value }) {
  if (value === undefined || value === null || value === '') return null
  return (
    <div className="flex gap-4 py-2 border-b border-edge last:border-0">
      <dt className="w-28 shrink-0 text-[11px] text-subtle">{label}</dt>
      <dd className="text-xs text-content">{value}</dd>
    </div>
  )
}

function EditField({ label, value, onChange, type = 'text' }) {
  return (
    <div className="flex gap-4 py-1.5 border-b border-edge last:border-0 items-center">
      <label className="w-28 shrink-0 text-[11px] text-subtle">{label}</label>
      <input
        type={type}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        className="flex-1 bg-surface-hi border border-edge rounded px-2 py-1 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors"
      />
    </div>
  )
}

function DeleteControls({ confirming, onStart, onConfirm, onCancel, pending, disabled, disabledTitle }) {
  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        <span className="text-[11px] text-bad-ink">Delete?</span>
        <button
          onClick={onConfirm}
          disabled={pending}
          className="px-2 py-1 rounded text-[11px] bg-bad/20 text-bad-ink hover:bg-bad/30 transition-colors"
        >
          Confirm
        </button>
        <button
          onClick={onCancel}
          className="px-2 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content transition-colors"
        >
          Cancel
        </button>
      </div>
    )
  }
  return (
    <button
      onClick={onStart}
      disabled={disabled}
      title={disabled ? disabledTitle : undefined}
      className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-bad-ink disabled:opacity-40 disabled:hover:text-subtle transition-colors"
    >
      <Trash2 size={11} />
      Delete
    </button>
  )
}

function Card({ title, children }) {
  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden">
      {title && (
        <div className="px-4 py-2.5 border-b border-edge">
          <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">{title}</h3>
        </div>
      )}
      <dl className="px-4 py-1">{children}</dl>
    </div>
  )
}

function RegionBadge({ name }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-brand/10 text-brand border border-brand/20">
      {name}
    </span>
  )
}

function contactDisplayName(c) {
  return [c.first_name, c.family_name].filter(Boolean).join(' ') || c.display_name || c.name
}

function ContactRow({ contact, assignment, onRemove, removing }) {
  return (
    <div className="flex items-start gap-2 py-2.5 border-b border-edge last:border-0 group">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-content">{contactDisplayName(contact)}</span>
          {contact.role && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-hi text-subtle border border-edge">{contact.role}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-3 mt-0.5">
          {contact.email && (
            <a href={`mailto:${contact.email}`} className="flex items-center gap-1 text-[11px] text-subtle hover:text-brand transition-colors">
              <Mail size={10} />{contact.email}
            </a>
          )}
          {contact.phone && (
            <a href={`tel:${contact.phone}`} className="flex items-center gap-1 text-[11px] text-subtle hover:text-brand transition-colors">
              <Phone size={10} />{contact.phone}
            </a>
          )}
        </div>
      </div>
      <button
        onClick={() => onRemove(assignment.id)}
        disabled={removing}
        title="Remove contact"
        className="opacity-0 group-hover:opacity-100 mt-0.5 p-0.5 text-subtle hover:text-bad-ink transition-all shrink-0 disabled:opacity-30"
      >
        <X size={11} />
      </button>
    </div>
  )
}

function ContactsCard({ siteName }) {
  const queryClient = useQueryClient()
  const [showPicker, setShowPicker] = useState(false)
  const [filter, setFilter] = useState('')
  const inputRef = useRef(null)

  const { data: assignments, isLoading: loadingAssignments } = useQuery({
    queryKey: ['contact-assignments', siteName],
    queryFn: () => fetchContactAssignments({ site_name: siteName }),
    enabled: !!siteName,
  })

  const { data: allContactsData } = useQuery({
    queryKey: ['contacts-all'],
    queryFn: () => fetchContacts({ limit: 1000 }),
    enabled: !!siteName,
  })

  const allContacts = allContactsData?.items ?? allContactsData ?? []
  const assignedNames = new Set((assignments ?? []).map(a => a.contact_name))
  const assignedContacts = allContacts.filter(c => assignedNames.has(c.name))
  const availableContacts = allContacts.filter(c => !assignedNames.has(c.name))
  const filteredAvailable = filter
    ? availableContacts.filter(c =>
        contactDisplayName(c).toLowerCase().includes(filter.toLowerCase()) ||
        c.name.toLowerCase().includes(filter.toLowerCase())
      )
    : availableContacts

  const addMutation = useMutation({
    mutationFn: (contact_name) => createContactAssignment({ contact_name, site_name: siteName }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact-assignments', siteName] })
      setFilter('')
      setShowPicker(false)
    },
  })

  const removeMutation = useMutation({
    mutationFn: deleteContactAssignment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contact-assignments', siteName] }),
  })

  useEffect(() => {
    if (showPicker) inputRef.current?.focus()
  }, [showPicker])

  if (loadingAssignments) return null

  return (
    <div className="flex-1 bg-surface border border-edge rounded-md overflow-hidden">
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Contacts</h3>
        <button
          onClick={() => setShowPicker(p => !p)}
          className="flex items-center gap-1 text-[10px] text-subtle hover:text-content transition-colors"
        >
          <Plus size={10} />
          Add
        </button>
      </div>

      {showPicker && (
        <div className="border-b border-edge px-3 py-2 space-y-1.5">
          <input
            ref={inputRef}
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder="Filter contacts…"
            className="w-full bg-surface-hi border border-edge rounded px-2.5 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors"
          />
          <div className="max-h-40 overflow-y-auto rounded border border-edge bg-canvas">
            {filteredAvailable.length === 0 ? (
              <div className="px-3 py-2 text-xs text-subtle">
                {availableContacts.length === 0 ? 'All contacts assigned.' : 'No matches.'}
              </div>
            ) : (
              filteredAvailable.map(c => (
                <button
                  key={c.name}
                  onClick={() => addMutation.mutate(c.name)}
                  disabled={addMutation.isPending}
                  className="w-full text-left px-3 py-2 text-xs border-b border-edge/50 last:border-0 hover:bg-surface-hi transition-colors disabled:opacity-50"
                >
                  <span className="text-content font-medium">{contactDisplayName(c)}</span>
                  {c.role && <span className="ml-2 text-[10px] text-subtle">{c.role}</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <div className="px-4 py-1">
        {assignedContacts.length === 0 && !showPicker && (
          <div className="py-2.5 text-xs text-subtle">No contacts assigned.</div>
        )}
        {assignedContacts.map(c => {
          const assignment = (assignments ?? []).find(a => a.contact_name === c.name)
          return (
            <ContactRow
              key={c.name}
              contact={c}
              assignment={assignment}
              onRemove={removeMutation.mutate}
              removing={removeMutation.isPending}
            />
          )
        })}
      </div>
    </div>
  )
}

// Where the site is: a region directly, an availability zone of one, or nowhere. A site is in one place only.
function PlacementCard({ site }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [placement, setPlacement] = useState(null)

  const mutation = useMutation({
    mutationFn: (next) => updateSite(site.id, next),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site', String(site.id)] })
      queryClient.invalidateQueries({ queryKey: ['sites'] })
      setEditing(false)
    },
  })

  const startEdit = () => {
    setPlacement({ region: site.availability_zone ? null : site.region, availability_zone: site.availability_zone })
    mutation.reset()
    setEditing(true)
    setTab('details')
  }

  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden">
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Region</h3>
        {!editing && (
          <button
            onClick={startEdit}
            className="flex items-center gap-1 text-[10px] text-subtle hover:text-content transition-colors"
          >
            <Pencil size={10} />
            Change
          </button>
        )}
      </div>

      {editing ? (
        <div className="px-3 py-2 space-y-2">
          <PlacementPicker
            value={placement}
            onChange={setPlacement}
            className="w-full bg-surface-hi border border-edge rounded px-2.5 py-1.5 text-xs text-content outline-none focus:border-brand/50 transition-colors"
          />
          {mutation.isError && <p className="text-[11px] text-bad-ink">Failed to place the site.</p>}
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setEditing(false)}
              className="px-2.5 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => mutation.mutate(placement)}
              disabled={mutation.isPending}
              className="px-2.5 py-1 rounded text-[11px] bg-brand text-white font-semibold disabled:opacity-40 transition-opacity"
            >
              {mutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <div className="px-4 py-2.5 flex flex-wrap items-center gap-2">
          {site.region ? (
            <>
              <RegionBadge name={site.region} />
              {site.availability_zone && (
                <>
                  <ChevronRight size={11} className="text-subtle" />
                  <RegionBadge name={site.availability_zone} />
                </>
              )}
            </>
          ) : (
            <span className="text-xs text-subtle">In no region.</span>
          )}
        </div>
      )}
    </div>
  )
}

// The site for its owner, on one screen: its state now in cards; its nodes, what is wrong with each and how it is now;
// beside them its reachability over the day, the latest changes and who to call. The node table and the changes have
// a height of their own and scroll within it, however many there are. With a card picked, the node table keeps to the
// nodes it is about.
function OverviewTab({ site, live }) {
  const [picked, setPicked] = useState(null)
  const { health, state, nodes, trends, compliance } = live

  return (
    <div className="p-6 flex flex-col gap-5 xl:h-full xl:min-h-0">
      <SiteCards
        state={state}
        measured={health.mode !== 'off' && !health.loading}
        inventoryNodes={nodes.inventoryNodes}
        flags={health.flags}
        collected={health.collected}
        trends={trends.data}
        compliance={compliance}
        picked={picked}
        onPick={setPicked}
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 xl:flex-1 xl:min-h-0">
        <SiteNodes
          className="xl:col-span-2 h-[460px] xl:h-auto xl:min-h-0"
          siteName={site.name}
          nodes={nodes.nodes}
          loading={nodes.loading}
          picked={picked}
          onClearPick={() => setPicked(null)}
        />
        <div className="flex flex-col gap-4 min-w-0 xl:min-h-0">
          <SiteReachability latency={nodes.latency} loss={nodes.loss} />
          <RecentChanges siteName={site.name} className="h-[320px] xl:h-auto xl:flex-1 xl:min-h-0" />
          <div className="shrink-0 max-h-[220px] overflow-auto rounded-md">
            <ContactsCard siteName={site.name} />
          </div>
        </div>
      </div>
    </div>
  )
}

// Where the site is and what it is: its region, its address and place on the map, and who made it. Edited here.
function DetailsTab({ site, editing, draft, onDraftChange }) {
  const hasCoords = site.latitude != null && site.longitude != null
  return (
    <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <div className="flex flex-col gap-4">
        <PlacementCard site={site} />
        <Card title="About">
          {editing ? (
            <>
              <EditField label="Name" value={draft.name} onChange={v => onDraftChange('name', v)} />
              <EditField label="Display Name" value={draft.display_name} onChange={v => onDraftChange('display_name', v)} />
              <EditField label="Address"      value={draft.address}      onChange={v => onDraftChange('address', v)} />
              <EditField label="City"         value={draft.city}         onChange={v => onDraftChange('city', v)} />
              <EditField label="Country"      value={draft.country}      onChange={v => onDraftChange('country', v)} />
              <EditField label="Latitude"  type="number" value={draft.latitude}  onChange={v => onDraftChange('latitude', v)} />
              <EditField label="Longitude" type="number" value={draft.longitude} onChange={v => onDraftChange('longitude', v)} />
            </>
          ) : (
            <>
              <Field label="Name"         value={site.name} />
              <Field label="Display Name" value={site.display_name} />
              <Field label="Address"      value={site.address} />
              <Field label="City"         value={site.city} />
              <Field label="Country"      value={site.country} />
              {hasCoords && <Field label="Coords" value={`${site.latitude}, ${site.longitude}`} />}
              <AuditFields item={site} labelClass="w-28" />
            </>
          )}
        </Card>
      </div>
      <div className="bg-surface border border-edge rounded-md overflow-hidden h-[360px]">
        {hasCoords ? (
          <SiteMap sites={[site]} fit />
        ) : (
          <div className="flex items-center justify-center h-full gap-2 text-xs text-subtle">
            <MapPin size={14} />
            No coordinates set
          </div>
        )}
      </div>
    </div>
  )
}

// The site's state in a line beside its name: a dot and what is wrong, or that all measured is well.
function SiteState({ state }) {
  if (!state) return null
  const lines = describe(state)
  return (
    <span className="flex items-center gap-2 text-xs text-content min-w-0">
      <span
        className="inline-block w-2 h-2 rounded-full shrink-0"
        style={state.status === 'unmeasured'
          ? { border: '1.5px solid var(--status-unmeasured)' }
          : { background: `var(--status-${state.status})` }}
      />
      <span className="truncate">{lines.length ? lines.map(l => l.text).join(' · ') : STATUSES[state.status].label}</span>
    </span>
  )
}

export default function SitePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  // The overview for a tab that is not one, such as the node list this page once had.
  const activeTab = TABS.some(t => t.key === searchParams.get('tab')) ? searchParams.get('tab') : 'overview'
  const getInitialData = useSiteInitialData(id)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  const { data: site, isLoading } = useQuery({
    queryKey: ['site', id],
    queryFn: () => fetchSite(id),
    initialData: getInitialData,
    initialDataUpdatedAt: 0,
  })

  const siteName = site?.name

  const updateMutation = useMutation({
    mutationFn: (patch) => updateSite(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site', id] })
      queryClient.invalidateQueries({ queryKey: ['sites'] })
      setEditing(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteSite(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sites'] })
      navigate('/network/sites')
    },
  })

  const startEdit = () => {
    setDraft({
      name: site.name,
      display_name: site.display_name,
      address: site.address,
      city: site.city,
      country: site.country,
      latitude: site.latitude,
      longitude: site.longitude,
    })
    setEditing(true)
  }

  const cancelEdit = () => {
    setDraft(null)
    setEditing(false)
    setDeleteConfirm(false)
    updateMutation.reset()
  }

  const setDraftField = (key, value) => setDraft(d => ({ ...d, [key]: value }))

  const saveEdit = () => {
    if (!draft.name?.trim()) return
    const patch = { ...draft, name: draft.name.trim() }
    patch.latitude = patch.latitude !== '' && patch.latitude != null ? Number(patch.latitude) : null
    patch.longitude = patch.longitude !== '' && patch.longitude != null ? Number(patch.longitude) : null
    updateMutation.mutate(patch)
  }

  const { data: nodeData } = useQuery({
    queryKey: ['nodes-count', id],
    queryFn: () => fetchNodes({ site: siteName, limit: 1 }),
    enabled: !!siteName,
  })
  const nodeCount = nodeData?.total ?? null

  const health = useSiteHealth()
  const live = {
    health,
    state: siteName ? health.sites.get(siteName) ?? (health.mode === 'off' ? null : { status: 'unmeasured', counts: {} }) : null,
    nodes: useSiteNodes(siteName, health.flags, health.collected, '-24h'),
    trends: useHealthTrends(health.flags, siteName),
    compliance: useQuery({
      queryKey: ['site-compliance', siteName],
      queryFn: () => fetchSiteCompliance(siteName),
      enabled: !!siteName,
    }),
  }
  const { data: dashboards } = useQuery({ queryKey: ['grafana-dashboards'], queryFn: fetchGrafanaDashboards, retry: false, staleTime: 5 * 60_000 })
  const grafana = dashboards?.some(d => d.uid === 'acex-site') && siteName
    ? `${GRAFANA_URL}/d/acex-site?var-site=${encodeURIComponent(siteName)}`
    : null

  const setTab = tab => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    next.set('tab', tab)
    return next
  }, { replace: true })

  usePageAiContext({
    pageName: `Site: ${site?.display_name || site?.name || id}`,
    tabName: TABS.find(t => t.key === activeTab)?.label,
    context: activeTab === 'overview' ? buildSiteContext(site, nodeCount, live) : '',
  })

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-6 py-3 border-b border-edge shrink-0">
        <Link
          to="/network/sites"
          className="inline-flex items-center gap-1 text-[11px] text-subtle hover:text-content mb-2 transition-colors"
        >
          <ChevronLeft size={11} />
          Sites
        </Link>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-sm font-semibold text-content shrink-0">
              {isLoading ? '—' : (site?.display_name || site?.name || name)}
            </h1>
            {site?.name && site.name !== site?.display_name && (
              <span className="text-[10px] text-subtle font-mono shrink-0">{site.name}</span>
            )}
            {(site?.region || site?.availability_zone) && (
              <span className="text-[11px] text-subtle shrink-0">{[site.availability_zone, site.region].filter(Boolean).join(' · ')}</span>
            )}
            <span className="w-px h-3.5 bg-edge shrink-0" />
            <SiteState state={live.state} />
          </div>

          {!isLoading && site && !editing && (
            <div className="flex items-center gap-2 shrink-0">
              {grafana && (
                <a
                  href={grafana}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
                >
                  <ExternalLink size={11} />
                  Grafana
                </a>
              )}
              <button
                onClick={startEdit}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
              >
                <Pencil size={11} />
                Edit
              </button>
              {deleteMutation.isError && (
                <span className="text-[11px] text-bad-ink">Delete failed.</span>
              )}
              <DeleteControls
                confirming={deleteConfirm}
                onStart={() => setDeleteConfirm(true)}
                onConfirm={() => deleteMutation.mutate()}
                onCancel={() => setDeleteConfirm(false)}
                pending={deleteMutation.isPending}
                disabled={nodeCount > 0}
                disabledTitle="Cannot delete: node instances still reference this site."
              />
            </div>
          )}

          {editing && (
            <div className="flex items-center gap-2">
              {updateMutation.isError && (
                <span className="text-[11px] text-bad-ink">Save failed.</span>
              )}
              {deleteMutation.isError && (
                <span className="text-[11px] text-bad-ink">Delete failed.</span>
              )}
              <DeleteControls
                confirming={deleteConfirm}
                onStart={() => setDeleteConfirm(true)}
                onConfirm={() => deleteMutation.mutate()}
                onCancel={() => setDeleteConfirm(false)}
                pending={deleteMutation.isPending}
                disabled={nodeCount > 0}
                disabledTitle="Cannot delete: node instances still reference this site."
              />
              <button
                onClick={cancelEdit}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
              >
                <X size={11} />
                Cancel
              </button>
              <button
                onClick={saveEdit}
                disabled={updateMutation.isPending}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40 transition-opacity"
              >
                <Check size={11} />
                {updateMutation.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-edge px-4 shrink-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
              activeTab === key
                ? 'border-brand text-content'
                : 'border-transparent text-subtle hover:text-content',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className={`flex-1 overflow-hidden flex flex-col ${activeTab !== 'topology' ? 'overflow-auto' : ''}`}>
        {isLoading ? (
          <div className="p-6 text-xs text-subtle animate-pulse">Loading…</div>
        ) : !site ? (
          <div className="p-6 text-xs text-subtle">Site not found.</div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="overflow-auto flex-1 min-h-0">
                <OverviewTab site={site} live={live} />
              </div>
            )}
            {activeTab === 'details' && (
              <div className="overflow-auto flex-1">
                <DetailsTab site={site} editing={editing} draft={draft} onDraftChange={setDraftField} />
              </div>
            )}
            {activeTab === 'compliance' && (
              <div className="overflow-auto flex-1">
                <SiteComplianceTab siteName={siteName} />
              </div>
            )}
            {activeTab === 'topology' && <SiteTopologyTab siteName={siteName} />}
          </>
        )}
      </div>
    </div>
  )
}
