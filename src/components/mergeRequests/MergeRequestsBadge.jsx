import { useOpenMergeRequests } from './useOpenMergeRequests'

/** How many merge requests wait, next to their link in the sidebar; a warning dot when a repository could not be asked. */
export default function MergeRequestsBadge({ collapsed }) {
  const { data } = useOpenMergeRequests()
  const count = data?.items?.length ?? 0
  const failed = (data?.errors?.length ?? 0) > 0

  if (count > 0) {
    return (
      <span
        title={`${count} merge ${count === 1 ? 'request is' : 'requests are'} waiting`}
        className={[
          'rounded-full bg-brand/15 text-brand font-semibold tabular-nums leading-4',
          collapsed ? 'absolute -top-0.5 right-1.5 px-1 text-[9px]' : 'ml-auto px-1.5 text-[10px]',
        ].join(' ')}
      >
        {count}
      </span>
    )
  }
  if (failed) {
    return (
      <span
        title="The merge requests of a git repository could not be listed"
        className={['h-1.5 w-1.5 rounded-full bg-warn', collapsed ? 'absolute top-0.5 right-3' : 'ml-auto'].join(' ')}
      />
    )
  }
  return null
}
