import { useQuery } from '@tanstack/react-query'
import { fetchMetricCatalog, queryMetrics } from '../api/metrics'
import { FLAGS, siteHealth, siteHealthQueries, measuredAspects } from '../components/map/siteHealth'

// Asked again this often, so that the map follows the network.
const REFRESH = 60_000

// An answer that only says InfluxDB did not answer: the last answer is kept, and shown as of when it came.
class Unavailable extends Error {}

// The state of every site, from the health the telemetry agents sum up. What it is, beside `sites` (by site name):
//
//   off      nothing to show: no InfluxDB (`reason` 'not_configured'), no permission ('forbidden'), or no flag
//            collected ('not_collected'). The map is drawn without states, as it was before there were any.
//   live     the states now.
//   stale    InfluxDB did not answer the last time; the states are those of `asOf`.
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

  const health = useQuery({
    queryKey: ['metrics', 'site-health', flags],
    queryFn: async () => {
      const { results } = await queryMetrics(siteHealthQueries(flags))
      if (results.some(r => r.error_code === 'unavailable')) throw new Unavailable()
      return siteHealth(flags, results)
    },
    enabled: flags.length > 0,
    refetchInterval: REFRESH,
    retry: 1,
  })

  const offBecause = reasonOff(catalog, health, flags)
  if (offBecause) return { mode: 'off', reason: offBecause, sites: new Map(), aspects: [] }
  return {
    mode: health.isError ? 'stale' : 'live',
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
