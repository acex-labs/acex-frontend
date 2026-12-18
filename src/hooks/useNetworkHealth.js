import { useQuery } from '@tanstack/react-query'
import { useMetricsQuery } from './useMetricsQuery'
import { fetchMetricCatalog } from '../api/metrics'
import { fetchNodes } from '../api/inventory'
import { trendQueries, trends, SiteNodesQuery } from '../components/dashboard/networkHealth'
import { NodeLiveQuery } from '../components/nodes/nodeHealth'

// Asked again this often, as the map is; the day's trend, whose points are hours, less often.
const REFRESH = 60_000
const TREND_REFRESH = 5 * 60_000

// Each collected flag's sum per hour over the last day, and the nodes reporting each hour: by metric, as points; of
// one site's nodes with `site`. Nothing while no flag is collected.
export function useHealthTrends(flags, site = null) {
  return useMetricsQuery({
    queryKey: ['metrics', 'health-trends', flags, site],
    queries: flags.length ? trendQueries(flags, site) : [],
    refetchInterval: TREND_REFRESH,
    select: results => trends(flags, results),
  })
}

// One site's nodes with their state, latency, CPU and uptime now, and the site's latency and loss over `span`.
export function useSiteNodes(site, flags, collected, span = '-1h') {
  const states = useCatalogStates()
  const inventory = useQuery({
    queryKey: ['nodes', { site, limit: 500 }],
    queryFn: () => fetchNodes({ site, limit: 500 }),
    enabled: !!site,
    staleTime: 60_000,
  })
  const query = new SiteNodesQuery(site, flags, collected, span)
  const metrics = useMetricsQuery({
    queryKey: ['metrics', 'site-nodes', site, query.queries()],
    queries: query.queries(),
    enabled: !!site && flags.length > 0,
    refetchInterval: REFRESH,
  })
  const results = metrics.data ?? []
  return {
    loading: inventory.isLoading || (flags.length > 0 && metrics.isLoading),
    inventoryNodes: inventory.data?.total ?? null,
    nodes: inventory.data || metrics.data ? query.nodes(results, inventory.data?.items ?? [], states) : [],
    latency: query.trend(results, 'latencyTrend'),
    loss: query.trend(results, 'lossTrend'),
  }
}

// One node's live readouts (NodeLiveQuery): its health now, its reachability, CPU and memory over the day, its uptime
// and its interfaces. The states the interfaces' statuses are told by come from the catalog.
export function useNodeLive(nodeId, flags, collected) {
  const states = useCatalogStates()
  const query = new NodeLiveQuery(nodeId, flags, collected)
  const metrics = useMetricsQuery({
    queryKey: ['metrics', 'node-live', nodeId, query.queries()],
    queries: query.queries(),
    enabled: nodeId != null && collected.size > 0,
    refetchInterval: REFRESH,
  })
  const answer = query.answer(metrics.data ?? [])
  return {
    loading: metrics.isLoading,
    stale: metrics.isError && !!metrics.data,
    asOf: metrics.dataUpdatedAt ? new Date(metrics.dataUpdatedAt) : null,
    health: metrics.data ? query.health(answer, states) : null,
    hardware: query.hardware(answer, states),
    latency: query.points(answer, 'latency'),
    loss: query.points(answer, 'loss'),
    cpu: query.points(answer, 'cpu'),
    memory: query.memory(answer),
    uptime: answer.uptime?.series?.[0]?.value ?? null,
    interfaces: query.interfaces(answer),
  }
}

// The labels of each state metric's values, by metric, from the catalog: how a fan's 3 is told ("warning").
export function useCatalogStates() {
  const { data } = useQuery({ queryKey: ['metrics', 'catalog'], queryFn: fetchMetricCatalog, staleTime: 5 * 60_000, retry: false })
  return Object.fromEntries((data ?? []).filter(m => Object.keys(m.states ?? {}).length).map(m => [m.name, m.states]))
}
