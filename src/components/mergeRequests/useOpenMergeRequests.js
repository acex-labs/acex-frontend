import { useQuery } from '@tanstack/react-query'
import { fetchOpenMergeRequests } from '../../api/gitRepositories'

export const OPEN_MERGE_REQUESTS = ['open-merge-requests']

// The backend remembers what each git host said for a minute, and forgets it at once when the repository's
// webhook reports a change. So asking this often is cheap, and shows a change soon where there is a webhook.
const REFRESH_MS = 30_000

/** The merge requests that wait to be merged: { items, errors, truncated }. Asked for again twice a minute. */
export function useOpenMergeRequests() {
  return useQuery({
    queryKey: OPEN_MERGE_REQUESTS,
    queryFn: fetchOpenMergeRequests,
    // A backend from before this list refuses the address: then nothing is shown, and it is not asked again.
    retry: false,
    refetchInterval: query => (query.state.error?.status >= 400 && query.state.error?.status < 500 ? false : REFRESH_MS),
  })
}

/** Where a merge request belongs, in words: the site of its repository, or the repository when it has no site. */
export const placeOf = item => (item.site ? `site ${item.site}` : `repository ${item.repository}`)

/** [{ site, items }] with the sites by name and the merge requests without a site last. */
export function bySite(items) {
  const groups = new Map()
  for (const item of items) {
    const site = item.site ?? null
    if (!groups.has(site)) groups.set(site, [])
    groups.get(site).push(item)
  }
  return [...groups.entries()]
    .map(([site, inSite]) => ({ site, items: inSite }))
    .sort((a, b) => (a.site === null) - (b.site === null) || String(a.site).localeCompare(String(b.site)))
}
