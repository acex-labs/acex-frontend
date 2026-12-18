import { useState } from 'react'
import { ChevronDown, ChevronRight, X } from 'lucide-react'
import { SEVERITY } from '../map/siteHealth'
import { siteName, told, STATUS_CARDS, cardCount } from './networkHealth'
import { Dot, Row } from './cardParts'
import SitePanel from './SitePanel'
import RegionPanel from './RegionPanel'
import InventoryPanel from './InventoryPanel'

// A list's head: what it lists and how many, a way to fold it, and a way out of a picked flag.
function ListHead({ open, onToggle, title, count, onClear }) {
  return (
    <div className="flex items-center gap-2 px-3.5 py-2.5">
      <button onClick={onToggle} className="flex items-center gap-1.5 min-w-0 flex-1 text-left">
        {open ? <ChevronDown size={12} className="text-subtle shrink-0" /> : <ChevronRight size={12} className="text-subtle shrink-0" />}
        <span className="text-[10px] font-semibold uppercase tracking-widest text-subtle truncate">{title}</span>
        <span className="text-[11px] text-content tabular-nums">{count}</span>
      </button>
      {onClear && (
        <button onClick={onClear} className="text-subtle hover:text-content" title="Show all that needs attention">
          <X size={13} />
        </button>
      )}
    </div>
  )
}

function Rows({ children }) {
  return <div className="overflow-auto min-h-0 border-t border-edge px-2 py-1.5">{children}</div>
}

function AllWell({ children }) {
  return <div className="flex items-center gap-2 px-1.5 py-1.5 text-xs text-content"><Dot status="ok" /> {children}</div>
}

// The regions, those with a site in trouble worst first; the rest folded into a line that opens them.
function RegionList({ regions, info, onSelect, ...head }) {
  const [rest, setRest] = useState(false)
  const troubled = regions.filter(r => SEVERITY[r.worst] >= SEVERITY.silent)
  const well = regions.length - troubled.length
  const row = region => (
    <Row key={region.key} status={region.worst} title={region.title(info.get(region.key))} onClick={() => onSelect(region)}>
      {region.told()}
    </Row>
  )
  return (
    <>
      <ListHead {...head} title="Needs attention" count={troubled.length ? `${troubled.length} of ${regions.length} regions` : null} />
      {head.open && (
        <Rows>
          {troubled.length === 0 && <AllWell>All measured regions are ok</AllWell>}
          {troubled.map(row)}
          {well > 0 && (
            <button
              onClick={() => setRest(!rest)}
              className="w-full flex items-center gap-1 px-1.5 py-1 text-[11px] text-subtle hover:text-content transition-colors"
            >
              {rest ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
              {troubled.length ? `${well} more ${well === 1 ? 'region' : 'regions'}, well or not measured` : `All ${well} regions`}
            </button>
          )}
          {rest && regions.filter(r => !troubled.includes(r)).map(row)}
        </Rows>
      )}
    </>
  )
}

// The sites with nodes in the inventory that do not report now, those with the most missing first: the blind spots.
function CoverageList({ sites, health, inventory, onSelect, ...head }) {
  const nodesAt = new Map((inventory?.per_site ?? []).map(s => [s.name, s.nodes]))
  const missing = site => (nodesAt.get(site.name) ?? 0) - (health.sites.get(site.name)?.reporting ?? 0)
  const listed = sites.filter(site => missing(site) > 0)
    .sort((a, b) => missing(b) - missing(a) || siteName(a).localeCompare(siteName(b)))
  return (
    <>
      <ListHead {...head} title="Sites with nodes not reporting" count={listed.length} />
      {head.open && (
        <Rows>
          {listed.length === 0 && <AllWell>Every node in the inventory reports</AllWell>}
          {listed.map(site => (
            <Row
              key={site.id}
              status={(health.sites.get(site.name)?.status ?? 'unmeasured') === 'unmeasured' ? 'unmeasured' : 'silent'}
              title={siteName(site)}
              aside={site.region}
              onClick={() => onSelect(site)}
            >
              {`${missing(site)} of ${nodesAt.get(site.name)} nodes not reporting`}
            </Row>
          ))}
        </Rows>
      )}
    </>
  )
}

// The sites that ask to be looked at, worst first; or, with a status card picked, those where its flags are raised.
function SiteList({ sites, health, card, onSelect, ...head }) {
  const picked = STATUS_CARDS.find(c => c.key === card)
  const stateOf = site => health.sites.get(site.name)
  const listed = sites
    .filter(site => picked
      ? cardCount(picked, stateOf(site)) > 0
      : SEVERITY[stateOf(site)?.status] >= SEVERITY.silent)
    .sort((a, b) => SEVERITY[stateOf(b).status] - SEVERITY[stateOf(a).status] || siteName(a).localeCompare(siteName(b)))
  return (
    <>
      <ListHead {...head} title={picked ? `Sites with ${picked.noun}` : 'Needs attention'} count={listed.length} />
      {head.open && (
        <Rows>
          {listed.length === 0 && <AllWell>{picked ? `No site has ${picked.noun}` : 'All measured sites are ok'}</AllWell>}
          {listed.map(site => (
            <Row
              key={site.id}
              status={stateOf(site).status}
              title={siteName(site)}
              aside={picked && site.region ? site.region : null}
              onClick={() => onSelect(site)}
            >
              {told(stateOf(site))}
            </Row>
          ))}
        </Rows>
      )}
    </>
  )
}

// The card over the map, beside its left edge, or along its bottom as a sheet when the map is narrow. It shows the
// site picked; else the region picked; else what the card picked in the row above is about (`card`: a status card's
// sites, the sites with nodes not reporting, or the inventory); else what needs attention: the regions where there are
// regions (`regions`), the sites where there are not.
export default function MapCard({
  sheet, sites, health, inventory, regions, regionInfo, site, region, card,
  onPickCard, onSelectSite, onSelectRegion, onCloseSite, onCloseRegion,
}) {
  const [open, setOpen] = useState(!sheet)
  const head = { open, onToggle: () => setOpen(!open), onClear: card ? () => onPickCard(null) : null }
  const place = sheet
    ? 'left-0 right-0 bottom-0 max-h-[65%] rounded-t-lg border-x-0 border-b-0'
    : 'left-3 top-3 w-[320px] max-h-[calc(100%-24px)] rounded-lg'

  let content
  if (site) {
    content = (
      <SitePanel
        key={site.id}
        site={site}
        health={health}
        back={region ? region.title(regionInfo.get(region.key)) : null}
        onBack={onCloseSite}
        onClose={region ? onCloseRegion : onCloseSite}
      />
    )
  } else if (region) {
    content = (
      <RegionPanel key={region.key} region={region} info={regionInfo.get(region.key)} onSelectSite={onSelectSite} onClose={onCloseRegion} />
    )
  } else if (card === 'inventory') {
    content = (
      <InventoryPanel summary={inventory} regions={regions} regionInfo={regionInfo} onSelectRegion={onSelectRegion} onClose={() => onPickCard(null)} />
    )
  } else if (card === 'coverage') {
    content = <CoverageList {...head} sites={sites} health={health} inventory={inventory} onSelect={onSelectSite} />
  } else if (regions && !card) {
    content = <RegionList {...head} regions={regions} info={regionInfo} onSelect={onSelectRegion} />
  } else {
    content = <SiteList {...head} sites={sites} health={health} card={card} onSelect={onSelectSite} />
  }

  return (
    <div className={`absolute z-10 flex flex-col overflow-hidden bg-surface/95 backdrop-blur border border-edge shadow-[0_8px_28px_rgba(0,0,0,0.28)] ${place}`}>
      {content}
    </div>
  )
}
