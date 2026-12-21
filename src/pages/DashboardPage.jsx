import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchInventorySummary, fetchAllSites, fetchRegions } from '../api/inventory'
import { fetchComplianceOverview, COMPLIANCE_STALE_TIME } from '../api/compliance'
import SiteMap from '../components/map/SiteMap'
import { STATUSES } from '../components/map/siteHealth'
import { useSiteHealth } from '../hooks/useSiteHealth'
import { useHealthTrends } from '../hooks/useNetworkHealth'
import KpiRow from '../components/dashboard/KpiRow'
import MapCard from '../components/dashboard/MapCard'
import { Region, NO_REGION } from '../components/dashboard/regions'
import GlobalSearch from '../components/search/GlobalSearch'

// The map's card covers its left edge, or its bottom once the map is narrower than this.
const SHEET_BELOW = 720
const CARD = 320 + 12

// The sites per state, beside the map's title.
function SiteStates({ health, sites }) {
  if (health.mode === 'off') return null
  const counts = {}
  for (const site of sites) {
    if (site.latitude == null || site.longitude == null) continue
    const status = health.sites.get(site.name)?.status ?? 'unmeasured'
    counts[status] = (counts[status] ?? 0) + 1
  }
  return (
    <div className="flex items-center gap-3 flex-wrap text-[11px] text-subtle">
      {Object.keys(STATUSES).filter(s => counts[s]).map(status => (
        <span key={status} className="flex items-center gap-1.5">
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={status === 'unmeasured'
              ? { border: '1.5px solid var(--status-unmeasured)' }
              : { background: `var(--status-${status})` }}
          />
          <span className="tabular-nums text-content">{counts[status]}</span> {STATUSES[status].label.toLowerCase()}
        </span>
      ))}
    </div>
  )
}

// An element's size, followed as it changes.
function useSize() {
  const ref = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, size]
}

export default function DashboardPage() {
  const { data: inventory } = useQuery({
    queryKey: ['inventory', 'summary'],
    queryFn: () => fetchInventorySummary(),
    staleTime: 60_000,
  })
  const nodesAt = new Map((inventory?.per_site ?? []).map(s => [s.name, s.nodes]))

  const { data: sites = [] } = useQuery({
    queryKey: ['all-sites'],
    queryFn: fetchAllSites,
    staleTime: 120_000,
  })

  const compliance = useQuery({
    queryKey: ['compliance', 'overview'],
    queryFn: fetchComplianceOverview,
    staleTime: COMPLIANCE_STALE_TIME,
  })

  const health = useSiteHealth()
  const trends = useHealthTrends(health.flags)

  // The overview is by region where the network has regions; else by site.
  const { data: regionList } = useQuery({
    queryKey: ['regions', { limit: 500 }],
    queryFn: () => fetchRegions({ limit: 500 }),
    staleTime: 120_000,
  })
  const regionInfo = new Map((regionList?.items ?? []).map(r => [r.name, r]))
  const regions = sites.some(s => s.region) && health.mode !== 'off' ? Region.all(sites, health, nodesAt) : null

  // The region and site picked, and the card picked in the row: in the address, so that back and a shared link
  // bring them again. Each pick is a step back can undo.
  const [params, setParams] = useSearchParams()
  const selected = sites.find(s => String(s.id) === params.get('site')) ?? null
  const region = regions?.find(r => r.key === params.get('region')) ?? null
  const card = params.get('card')
  const change = values => setParams(prev => {
    const next = new URLSearchParams(prev)
    for (const [key, value] of Object.entries(values)) {
      if (value == null) next.delete(key)
      else next.set(key, value)
    }
    return next
  })
  // A site picked while a region is open, but in another region, opens its own region behind it.
  const selectSite = site => change({ site: site.id, region: region ? (site.region || NO_REGION) : null })
  const selectRegion = r => change({ region: r.key, site: null })
  const closeSite = () => change({ site: null })
  const closeRegion = () => change({ site: null, region: null })
  const pickCard = key => change({ card: key, site: null, region: null })

  // Esc steps out: from the site to its region, from the region to the overview.
  useEffect(() => {
    if (!selected && !region) return
    const close = e => e.key === 'Escape' && (selected ? closeSite() : closeRegion())
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  })

  const [mapBox, mapSize] = useSize()
  const sheet = mapSize.width > 0 && mapSize.width < SHEET_BELOW
  const showCard = selected || region || card === 'inventory' || health.mode !== 'off'
  const inset = !showCard ? undefined : sheet ? { bottom: mapSize.height * 0.55 } : { left: CARD }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-auto p-6 flex flex-col gap-5">
        <GlobalSearch />

        <KpiRow
          inventory={inventory}
          health={health}
          trends={trends.data}
          compliance={compliance}
          regionOf={regions ? new Map(sites.map(s => [s.name, s.region || NO_REGION])) : null}
          picked={card}
          onPick={pickCard}
        />

        {/* Map: takes the height that is left, but never less than is usable; below that the page scrolls */}
        <div className={`flex-1 ${sheet ? 'min-h-[600px]' : 'min-h-[500px]'} flex flex-col bg-surface border border-edge rounded-md overflow-hidden`}>
          <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between gap-4">
            <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Sites</h3>
            <SiteStates health={health} sites={sites} />
          </div>
          <div ref={mapBox} className="relative flex-1 min-h-0">
            <SiteMap
              sites={sites}
              health={health.mode === 'off' ? null : health.sites}
              aspects={health.aspects}
              selected={selected?.id ?? null}
              focus={!selected && region ? region.sites : null}
              inset={inset}
              onSiteClick={selectSite}
            />
            {showCard && (
              <MapCard
                key={sheet}
                sheet={sheet}
                sites={sites}
                health={health}
                regions={regions}
                regionInfo={regionInfo}
                site={selected}
                region={region}
                inventory={inventory}
                card={card}
                onPickCard={pickCard}
                onSelectSite={selectSite}
                onSelectRegion={selectRegion}
                onCloseSite={closeSite}
                onCloseRegion={closeRegion}
              />
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
