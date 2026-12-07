import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchAllSites, fetchRegions } from '../api/inventory'

// One collator for every comparison: `localeCompare` makes a new one each time, which adds up with many sites.
const collator = new Intl.Collator()
const sorted = names => [...new Set(names)].sort(collator.compare)
const listed = value => (Array.isArray(value) ? value : value ? [value] : [])

// Every site and region name the inventory has, sorted. A site or region in the address (one name, or a list of them)
// is always among them, so the filter it sets can be seen and cleared. Pass `{ sites: false }` or `{ regions: false }`
// for a list that has only one of them.
// The queries share their cache with the dashboard map, the site rankings and the compliance pages.
export function useSiteRegionNames({ site = '', region = '' } = {}, { sites = true, regions = true } = {}) {
  const { data: allSites } = useQuery({
    queryKey: ['all-sites'],
    queryFn: fetchAllSites,
    staleTime: 120_000,
    enabled: sites,
  })
  const { data: regionData } = useQuery({
    queryKey: ['regions', 'all'],
    queryFn: () => fetchRegions({ limit: 1000 }),
    staleTime: 120_000,
    enabled: regions,
  })

  // Not sorted again by a render that changes neither the names nor the address, as typing in a search box does.
  const siteNames = useMemo(() => sorted([...(allSites ?? []).map(s => s.name), ...listed(site)]), [allSites, site])
  const regionNames = useMemo(
    () => sorted([...(regionData?.items ?? []).map(r => r.name), ...listed(region)]),
    [regionData, region],
  )

  return { sites: siteNames, regions: regionNames }
}

// The site and region dropdowns of a list, for its toolbar.
export function useSiteRegionFilters(current = {}, { sites = true, regions = true } = {}) {
  const names = useSiteRegionNames(current, { sites, regions })

  const filters = []
  if (sites) filters.push({ key: 'site', label: 'All sites', width: '150px', options: names.sites })
  if (regions) filters.push({ key: 'region', label: 'All regions', width: '150px', options: names.regions })
  return filters
}
