import { useQuery } from '@tanstack/react-query'
import { fetchAssetFilterOptions, fetchLogicalNodeFilterOptions, fetchSiteFilterOptions } from '../api/inventory'

// The values a list has that its filters can offer, as the server gives them (see useNodeFilterOptions for the nodes).
// Each key starts with the list's own, so whatever refreshes a list after an edit refreshes these too.
function useOptions(list, fetcher, none) {
  const { data } = useQuery({
    queryKey: [list, 'filter-options'],
    queryFn: fetcher,
    staleTime: 120_000,
  })
  return data ?? none
}

const NO_SITE_OPTIONS = { country: [], city: [] }
const NO_LOGICAL_NODE_OPTIONS = { role: [] }
const NO_ASSET_OPTIONS = { vendor: [], os: [], hardware_model: [], ned_id: [] }

export const useSiteFilterOptions = () => useOptions('sites', fetchSiteFilterOptions, NO_SITE_OPTIONS)
export const useLogicalNodeFilterOptions = () => useOptions('logical-nodes', fetchLogicalNodeFilterOptions, NO_LOGICAL_NODE_OPTIONS)
export const useAssetFilterOptions = () => useOptions('assets', fetchAssetFilterOptions, NO_ASSET_OPTIONS)
