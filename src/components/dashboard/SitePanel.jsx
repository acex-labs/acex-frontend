import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { STATUSES, SEVERITY, describe } from '../map/siteHealth'
import { fetchSiteCompliance, COMPLIANCE_STALE_TIME } from '../../api/compliance'
import { useSiteNodes } from '../../hooks/useNetworkHealth'
import { usePageAiContext } from '../../context/AiContext'
import { since, siteName, told, toldNode, pct } from './networkHealth'
import { Dot, Section, PanelHead, OpenButton, TroubledRows, Row } from './cardParts'
import Sparkline from './Sparkline'

const last = points => points?.findLast(p => p.v != null)?.v

// The site's nodes: those with something wrong, worst first; the rest when asked for. A node that only reports,
// without being in the inventory, has no page to go to.
function Nodes({ nodes, loading }) {
  const navigate = useNavigate()
  return (
    <Section title="Nodes" aside={nodes.length || null}>
      {loading ? <div className="text-xs text-subtle animate-pulse py-1">Loading…</div>
        : nodes.length === 0 ? <div className="text-xs text-subtle py-1">No nodes at this site.</div>
          : (
            <TroubledRows
              items={nodes}
              rest="well or not measured"
              row={n => (
                <Row
                  key={n.id ?? n.name}
                  status={n.status}
                  title={n.name}
                  disabled={n.id == null}
                  onClick={() => navigate(`/network/nodes/${n.id}`)}
                  aside={[n.latency != null && `${n.latency.toFixed(1)} ms`, n.uptime != null && `up ${since(n.uptime)}`]
                    .filter(Boolean).join(' · ')}
                >
                  {SEVERITY[n.status] >= SEVERITY.silent ? toldNode(n) : null}
                </Row>
              )}
            />
          )}
    </Section>
  )
}

// The site's state, its nodes worst first, its reachability over the last hour and its compliance; with the way to
// the site's own page. `back` names the region it was opened from. Its state is the AI assistant's context while it
// is open.
export default function SitePanel({ site, health, back, onBack, onClose }) {
  const navigate = useNavigate()
  const state = health.sites.get(site.name) ?? { status: 'unmeasured', counts: {} }
  const { nodes, latency, loss, loading } = useSiteNodes(site.name, health.flags, health.collected)
  const compliance = useQuery({
    queryKey: ['site-compliance', site.name],
    queryFn: () => fetchSiteCompliance(site.name),
    staleTime: COMPLIANCE_STALE_TIME,
  })
  const lines = describe(state)
  const place = [site.city, site.country].filter(Boolean).join(', ')
  const within = [site.availability_zone, site.region].filter(Boolean).join(' · ')

  usePageAiContext({
    pageName: 'Dashboard',
    tabName: siteName(site),
    context: [
      `Selected site: ${site.name}${within ? ` (${within})` : ''}`,
      `State: ${STATUSES[state.status].label}${lines.length ? ` — ${lines.map(l => l.text).join(', ')}` : ''}`,
      ...nodes.filter(n => SEVERITY[n.status] >= SEVERITY.silent).map(n => `  ${n.name}: ${toldNode(n)}`),
    ].join('\n'),
  })

  return (
    <>
      <PanelHead
        title={siteName(site)}
        subtitle={[place, within].filter(Boolean).join(' · ') || site.name}
        back={back}
        onBack={onBack}
        onClose={onClose}
      />

      <div className="px-3.5 pb-2.5 flex flex-wrap gap-x-3.5 gap-y-0.5 text-xs text-content">
        {lines.length
          ? lines.map(l => <div key={l.text} className="flex items-center gap-2"><Dot status={l.status} />{l.text}</div>)
          : <div className="flex items-center gap-2"><Dot status={state.status} />{STATUSES[state.status].label}</div>}
      </div>

      <div className="overflow-auto min-h-0 flex-1">
        <Nodes nodes={nodes} loading={loading} />

        {(latency || loss) && (
          <Section title="Reachability, 1 h">
            <div className="grid grid-cols-2 gap-3">
              {[['Latency', latency, v => `${v.toFixed(1)} ms`, 'var(--subtle)'],
                ['Loss', loss, v => `${v.toFixed(1)}%`, last(loss) > 0 ? 'var(--status-bad)' : 'var(--subtle)']]
                .filter(([, points]) => points)
                .map(([title, points, format, colour]) => (
                  <div key={title} className="min-w-0">
                    <div className="flex items-baseline justify-between gap-1 mb-1">
                      <span className="text-[11px] text-subtle">{title}</span>
                      <span className="text-xs text-content tabular-nums">{last(points) != null ? format(last(points)) : '—'}</span>
                    </div>
                    <Sparkline points={points} colour={colour} height={26} format={format} />
                  </div>
                ))}
            </div>
          </Section>
        )}

        <Section title="Compliance">
          <Compliance summary={compliance.data?.summary} loading={compliance.isLoading} error={compliance.isError} />
        </Section>
      </div>

      <OpenButton onClick={() => navigate(`/network/sites/${site.id}`)}>Open site</OpenButton>
    </>
  )
}

// Configuration and software compliance, side by side.
export function Compliance({ summary, loading, error }) {
  if (error) return <div className="text-xs text-subtle">Unavailable.</div>
  return (
    <div className="grid grid-cols-2 gap-3 text-xs">
      {[['Configuration', summary?.configuration], ['Software', summary?.software]].map(([title, part]) => (
        <div key={title} className="flex items-baseline justify-between gap-1">
          <span className="text-[11px] text-subtle">{title}</span>
          <span className={`tabular-nums text-content ${loading ? 'animate-pulse' : ''}`}>
            {loading ? '—' : pct(part?.compliance_percentage)}
          </span>
        </div>
      ))}
    </div>
  )
}
