import { useQuery } from '@tanstack/react-query'
import { fetchMetricCatalog } from '../api/metrics'
import { useMetricsQuery } from './useMetricsQuery'
import { FLAGS, TOTALS, siteHealth, siteHealthQueries, siteSeenQuery, measuredAspects } from '../components/map/siteHealth'

// Asked again this often, so that the map follows the network; what reads a day of rows, less often.
const REFRESH = 60_000
const SLOW_REFRESH = 5 * 60_000

// The state of every site, from the health the telemetry agents sum up. What it is, beside `sites` (by site name):
//
//   off      nothing to show: no InfluxDB (`reason` 'not_configured'), no permission ('forbidden'), or no flag
//            collected ('not_collected'). The map is drawn without states, as it was before there were any.
//   live     the states now.
//   stale    InfluxDB did not answer the last time, or answered with nothing where it just had values (useMetricsQuery);
//            the states are those of `asOf`.
//
// With it, `flags`: the health metrics collected, worst first; and `collected`: the names of all metrics collected.
// Each site's `counts` has its flags and the totals they are counted among (TOTALS), where those are collected.
export function useSiteHealth() {
  const catalog = useQuery({
    queryKey: ['metrics', 'catalog'],
    queryFn: fetchMetricCatalog,
    staleTime: 5 * 60_000,
    retry: false,
  })
  const flags = (catalog.data ?? [])
    .filter(m => m.collected && FLAGS.some(f => f.metric === m.name))
    .map(m => m.name)
    .sort((a, b) => FLAGS.findIndex(f => f.metric === a) - FLAGS.findIndex(f => f.metric === b))

  const totals = TOTALS.filter(t => (catalog.data ?? []).some(m => m.collected && m.name === t))

  const now = useMetricsQuery({
    queryKey: ['metrics', 'site-health', flags, totals],
    queries: flags.length ? siteHealthQueries(flags, totals) : [],
    refetchInterval: REFRESH,
  })
  const seen = useMetricsQuery({
    queryKey: ['metrics', 'site-seen', flags],
    queries: flags.length ? [siteSeenQuery(flags)] : [],
    refetchInterval: SLOW_REFRESH,
    select: results => results[0],
  })
  const health = { ...now, data: now.data ? siteHealth(flags, now.data, seen.data, totals) : undefined }

  const offBecause = reasonOff(catalog, health, flags)
  if (offBecause) return { mode: 'off', reason: offBecause, sites: new Map(), aspects: [], flags: [], collected: new Set() }
  return {
    mode: health.isError ? 'stale' : 'live',
    flags,
    collected: new Set((catalog.data ?? []).filter(m => m.collected).map(m => m.name)),
    sites: health.data ?? new Map(),
    asOf: health.dataUpdatedAt ? new Date(health.dataUpdatedAt) : null,
    aspects: measuredAspects(flags),
    loading: health.isLoading,
  }
}

function reasonOff(catalog, health, flags) {
  const failed = catalog.error ?? (health.data ? null : health.error)
  if (failed?.status === 403) return 'forbidden'
  if (failed?.detail?.code === 'not_configured') return 'not_configured'
  if (catalog.isSuccess && flags.length === 0) return 'not_collected'
  if (catalog.isLoading || catalog.isError) return 'loading'
  return null
}
