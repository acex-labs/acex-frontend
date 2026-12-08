import { useQuery } from '@tanstack/react-query'
import { fetchNodeFilterOptions } from '../api/inventory'

const NONE = { role: [], vendor: [], os: [] }

// The roles, vendors and operating systems that nodes have, for the node list's filters. The key starts with 'nodes',
// so whatever refreshes the node lists after an edit refreshes these too.
export function useNodeFilterOptions() {
  const { data } = useQuery({
    queryKey: ['nodes', 'filter-options'],
    queryFn: fetchNodeFilterOptions,
    staleTime: 120_000,
  })
  return data ?? NONE
}
