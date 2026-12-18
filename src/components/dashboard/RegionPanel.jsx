import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { SEVERITY } from '../map/siteHealth'
import { fetchComplianceOverview, COMPLIANCE_STALE_TIME } from '../../api/compliance'
import { usePageAiContext } from '../../context/AiContext'
import { siteName, told } from './networkHealth'
import { NO_REGION } from './regions'
import { Section, PanelHead, OpenButton, StateCounts, TroubledRows, Row } from './cardParts'
import { Compliance } from './SitePanel'

// A region: how many of its sites are in each state, those in trouble worst first (the rest when asked for), and its
// compliance; with the way to the region's own page. `info` is the region from the inventory, when it is one.
export default function RegionPanel({ region, info, onSelectSite, onClose }) {
  const navigate = useNavigate()
  const compliance = useQuery({
    queryKey: ['compliance', 'overview'],
    queryFn: fetchComplianceOverview,
    staleTime: COMPLIANCE_STALE_TIME,
  })
  const title = region.title(info)
  const sites = region.sites
    .map(site => ({ site, state: region.stateOf(site), status: region.stateOf(site).status }))
    .sort((a, b) => SEVERITY[b.status] - SEVERITY[a.status] || siteName(a.site).localeCompare(siteName(b.site)))

  usePageAiContext({
    pageName: 'Dashboard',
    tabName: title,
    context: [
      `Selected region: ${region.key === NO_REGION ? 'sites without a region' : region.key} — ${region.told()}`,
      ...sites.filter(s => SEVERITY[s.status] >= SEVERITY.silent).map(s => `  ${s.site.name}: ${told(s.state)}`),
    ].join('\n'),
  })

  return (
    <>
      <PanelHead
        title={title}
        subtitle={`${region.sites.length} ${region.sites.length === 1 ? 'site' : 'sites'} · ${region.reporting}${
          region.nodes != null ? ` of ${region.nodes}` : ''} nodes reporting`}
        onClose={onClose}
      />
      <div className="px-3.5 pb-2.5">
        <StateCounts counts={region.counts} />
      </div>

      <div className="overflow-auto min-h-0 flex-1">
        <Section title="Sites" aside={region.sites.length}>
          <TroubledRows
            items={sites}
            rest="well or not measured"
            row={({ site, state, status }) => (
              <Row key={site.id} status={status} title={siteName(site)} onClick={() => onSelectSite(site)}>
                {SEVERITY[status] >= SEVERITY.silent ? told(state) : null}
              </Row>
            )}
          />
        </Section>

        {region.key !== NO_REGION && (
          <Section title="Compliance">
            <Compliance
              summary={compliance.data?.regions?.[region.key]}
              loading={compliance.isLoading}
              error={compliance.isError}
            />
          </Section>
        )}
      </div>

      {info && <OpenButton onClick={() => navigate(`/network/regions/${info.id}`)}>Open region</OpenButton>}
    </>
  )
}

