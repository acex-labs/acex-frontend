import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queryMetrics } from '../api/metrics'

// How long an answer that suddenly has no values is doubted: a store that stays empty this long is taken at its word.
const DOUBT = 10 * 60_000

// An answer not to be shown: InfluxDB did not answer, or came back with nothing where it just had values.
export class Unavailable extends Error {}

// A batch of metric queries, asked again every `refetchInterval`, its answers (`select` makes them what the caller
// shows). The last answer is kept, and the query is in error, when InfluxDB does not answer, or when every series is
// suddenly empty though the answer before had values: a store that is restarting or compacting answers like that for a
// while, and a network does not stop reporting all at once. An answer that stays empty for long is believed.
export function useMetricsQuery({ queryKey, queries, enabled = true, refetchInterval, select }) {
  const client = useQueryClient()
  return useQuery({
    queryKey,
    queryFn: async () => {
      const { results } = await queryMetrics(queries)
      if (results.some(r => r.error_code === 'unavailable')) throw new Unavailable('InfluxDB did not answer')
      const before = client.getQueryState(queryKey)
      const emptied = results.every(r => !r.series?.length)
        && before?.data?.some(r => r.series?.length)
        && Date.now() - before.dataUpdatedAt < DOUBT
      if (emptied) throw new Unavailable('No values came back')
      return results
    },
    enabled: enabled && queries.length > 0,
    refetchInterval,
    retry: 1,
    select,
  })
}
