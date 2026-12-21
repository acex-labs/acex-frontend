import { useQueries } from '@tanstack/react-query'
import { fetchCves, CVES_KEY } from '../../api/cves'
import { TO_TRIAGE } from '../cve/cve'
import { configurationParts, softwareParts } from '../compliance/compliance'
import { STATUS_CARDS, cardCount, cardTrend, cleanFor, many } from './networkHealth'
import { Title, Figure, LinkCard, StatusCard, ComplianceCard, Coverage } from './cards'

const INVENTORY = [
  { key: 'nodes', label: 'Nodes' },
  { key: 'assets', label: 'Assets' },
  { key: 'sites', label: 'Sites' },
  { key: 'regions', label: 'Regions' },
]

// Why there is no live health, when it is worth saying: not when the user may not read metrics.
const OFF = {
  not_configured: 'Live health needs telemetry: no InfluxDB is set up.',
  not_collected: 'Live health needs telemetry: no telemetry agent collects any yet.',
}

// How many of each the inventory has, two by two; the zones beside the regions where there are any. Pressing it
// shows how the inventory divides on the map's card.
function InventoryCard({ summary, picked, onPick }) {
  return (
    <button
      onClick={onPick}
      aria-pressed={picked}
      className={`bg-surface border rounded-md px-3.5 py-3 grid grid-cols-2 gap-x-2 gap-y-2.5 min-w-0 text-left transition-colors ${
        picked ? 'border-brand' : 'border-edge hover:border-brand/40'}`}
    >
      {INVENTORY.map(({ key, label }) => (
        <span key={key} className="min-w-0 flex flex-col">
          <span className="text-[10px] uppercase tracking-normal text-subtle truncate">{label}</span>
          <span className="text-base font-semibold text-content tabular-nums leading-tight truncate">
            {summary?.[key] ?? <span className="animate-pulse text-subtle">—</span>}
            {key === 'regions' && summary?.availability_zones > 0 && (
              <span className="text-[11px] font-normal text-subtle"> · {summary.availability_zones} AZ</span>
            )}
          </span>
        </span>
      ))}
    </button>
  )
}

// What is open about vulnerabilities: the CVEs that may concern the inventory and no one has decided about yet (the
// Vulnerabilities page's triage view), how many of those CISA lists as exploited, and the backlog of what is to be
// fixed. Exploited ones waiting to be triaged raise it. Not shown when CVEs cannot be read.
const CVE_COUNTS = [
  { key: 'triage', query: { applicability: ['affected', 'unknown'], handling: TO_TRIAGE } },
  { key: 'exploited', query: { applicability: ['affected', 'unknown'], handling: TO_TRIAGE, kev: true } },
  { key: 'backlog', query: { backlog: true, resolved: false } },
]

function CveCard() {
  const answers = useQueries({
    queries: CVE_COUNTS.map(({ key, query }) => ({
      queryKey: [...CVES_KEY, 'dashboard', key],
      queryFn: () => fetchCves({ ...query, limit: 1 }),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  })
  if (answers.some(a => a.isError)) return null
  const [triage, exploited, backlog] = answers.map(a => a.data?.total)
  const loading = answers.some(a => a.isLoading)
  const dot = exploited > 0 ? 'var(--status-bad)' : null
  return (
    <LinkCard to="/vulnerabilities">
      <Title dot={dot}>CVEs</Title>
      <Figure value={loading ? null : triage} detail="to triage" />
      <div className="h-[22px] flex items-end text-[11px] text-subtle truncate">
        {!loading && (
          <span className="truncate">
            {exploited > 0 && <><span className="text-content tabular-nums">{exploited}</span> KEV · </>}
            <span className="text-content tabular-nums">{backlog}</span> backlog
          </span>
        )}
      </div>
    </LinkCard>
  )
}

// The dashboard's row of cards: the inventory, the network's health now, flagged upward, its compliance and its
// open vulnerabilities.
// Each count is told against what is monitored; where its flags are raised, in regions where the network has them
// (`regionOf`, by site name), else in sites, is in its tooltip and in the list the card opens. `picked` is the card whose content the map's card shows: a status card's sites, the sites with nodes not
// reporting ('coverage'), or the inventory ('inventory').
export default function KpiRow({ inventory, health, trends, compliance, regionOf, picked, onPick }) {
  const toggle = key => () => onPick(picked === key ? null : key)
  const reportingNow = [...health.sites.values()].reduce((sum, s) => sum + (s.reporting ?? 0), 0)
  const missing = health.mode !== 'off' && !health.loading && inventory ? inventory.nodes - reportingNow : null
  const sites = [...health.sites]
  const where = card => {
    const at = sites.filter(([, s]) => cardCount(card, s) > 0).map(([name]) => name)
    if (!regionOf) return `at ${at.length} ${at.length === 1 ? 'site' : 'sites'}`
    const n = new Set(at.map(name => regionOf.get(name))).size
    return `in ${n} ${n === 1 ? 'region' : 'regions'}`
  }
  const loaded = health.mode !== 'off' && !health.loading
  const reporting = sites.reduce((sum, [, s]) => sum + (s.reporting ?? 0), 0)
  const total = metric => sites.reduce((sum, [, s]) => sum + (s.counts[metric] ?? 0), 0)
  const cards = health.mode === 'off' ? [] : STATUS_CARDS.filter(c => c.metrics.some(m => health.flags.includes(m)))
  const configuration = compliance.data?.summary.configuration
  const software = compliance.data?.summary.software

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        <InventoryCard summary={inventory} picked={picked === 'inventory'} onPick={toggle('inventory')} />
        {health.mode !== 'off' && (
          <StatusCard
            title="Reporting"
            value={loaded ? reporting : null}
            measured
            detail={inventory ? `of ${many(inventory.nodes)} nodes` : 'nodes'}
            footer={<Coverage missing={missing} />}
            dot={missing == null ? null : missing > 0 ? 'var(--status-silent)' : 'var(--status-ok)'}
            picked={picked === 'coverage'}
            onPick={toggle('coverage')}
          />
        )}
        {cards.map(card => {
          const n = Math.round(sites.reduce((sum, [, s]) => sum + cardCount(card, s), 0))
          // What the count is of, raised or not: what is monitored, the nodes reporting or what the agents count. The
          // card's title says what it counts; the tooltip says it whole, and where it is raised.
          const counted = card.among && health.collected.has(card.among.metric)
          const of = counted ? total(card.among.metric) : reporting
          const among = counted || card.key === 'down' ? `of ${many(of)}` : `on ${many(reporting)} ${reporting === 1 ? 'node' : 'nodes'}`
          const noun = counted ? card.among.noun : 'nodes'
          const amongFull = `${n} ${card.key === 'down' || counted ? `of ${many(of)} ${noun}` : `on ${many(reporting)} nodes`}${n ? `, ${where(card)}` : ''}`
          const points = cardTrend(card, trends)
          return (
            <StatusCard
              key={card.key}
              title={card.title}
              value={loaded ? n : null}
              measured={!loaded || reporting > 0}
              detail={among}
              hint={amongFull}
              status={card.status}
              points={points}
              clean={cleanFor(points)}
              picked={picked === card.key}
              onPick={toggle(card.key)}
            />
          )
        })}
        <ComplianceCard
          title="Configuration"
          to="/compliance/overview"
          summary={configuration}
          parts={configurationParts(configuration ?? {})}
          of={configuration ? `${configuration.compliant_count} of ${configuration.total_desired}` : ''}
          loading={compliance.isLoading}
        />
        <ComplianceCard
          title="Software"
          to="/compliance/software"
          summary={software}
          parts={softwareParts(software)}
          of={software ? `${software.golden_count + software.accepted_count} of ${software.golden_count + software.accepted_count + software.not_allowed_count}` : ''}
          loading={compliance.isLoading}
        />
        <CveCard />
      </div>
      {health.mode === 'off' && OFF[health.reason] && <div className="text-[11px] text-subtle">{OFF[health.reason]}</div>}
      {health.mode === 'stale' && (
        <div className="text-[11px]" style={{ color: 'var(--status-warn-ink)' }}>
          InfluxDB did not answer{health.asOf ? `; as of ${health.asOf.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
        </div>
      )}
    </div>
  )
}
