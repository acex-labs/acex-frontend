import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ExternalLink, GitPullRequest } from 'lucide-react'
import { formatAge } from '../config/time'
import { bySite, useOpenMergeRequests } from './useOpenMergeRequests'
import { formatDateTime } from '../../time/time'

function Row({ item }) {
  const from = item.sent_by ? `sent by ${item.sent_by}` : item.author ? `opened by ${item.author}` : null
  return (
    <DropdownMenu.Item asChild>
      <a
        href={item.url}
        target="_blank"
        rel="noreferrer"
        className="group flex items-start gap-2 rounded px-2 py-1.5 outline-none data-[highlighted]:bg-surface-hi"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[12px] text-content">{item.title}</span>
            {item.has_conflicts && (
              <span
                title="The git host says it cannot be merged as it is"
                className="shrink-0 rounded bg-warn/10 px-1 py-px text-[10px] leading-4 text-warn-ink"
              >
                Conflicts
              </span>
            )}
          </span>
          <span className="block truncate text-[11px] text-subtle">
            {item.repository} !{item.number}
            {from && ` · ${from}`}
            {' · '}
            <span title={formatDateTime(item.created_at)}>{formatAge(item.created_at)}</span>
          </span>
        </span>
        <ExternalLink size={11} className="mt-1 shrink-0 text-subtle group-data-[highlighted]:text-brand" />
      </a>
    </DropdownMenu.Item>
  )
}

/**
 * The sidebar's way to the merge requests that wait: how many there are and, when opened, which they are
 * for each site, each a link to the git host where it is merged. Not shown while nothing waits.
 */
export default function MergeRequestsMenu({ collapsed }) {
  const { data } = useOpenMergeRequests()
  const items = data?.items ?? []
  const errors = data?.errors ?? []
  if (items.length === 0 && errors.length === 0) return null

  const count = items.length
  const summary = count > 0
    ? `${count} merge ${count === 1 ? 'request is' : 'requests are'} waiting`
    : 'The merge requests of a git repository could not be listed'

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          title={summary}
          aria-label={`Merge requests: ${summary}`}
          className={[
            'relative flex items-center gap-2 w-full py-1 rounded text-[12px] transition-colors duration-150',
            'text-subtle hover:text-content hover:bg-surface-hi data-[state=open]:text-content data-[state=open]:bg-surface-hi',
            collapsed ? 'justify-center px-0' : 'pl-3 pr-2',
          ].join(' ')}
        >
          <GitPullRequest size={13} className={count > 0 ? 'shrink-0 text-brand' : 'shrink-0'} />
          {!collapsed && <span className="flex-1 text-left">Merge requests</span>}
          {count > 0 ? (
            <span
              className={[
                'rounded-full bg-brand/15 text-brand font-semibold tabular-nums leading-4',
                collapsed ? 'absolute -top-0.5 right-1.5 px-1 text-[9px]' : 'px-1.5 text-[10px]',
              ].join(' ')}
            >
              {count}
            </span>
          ) : (
            <span className={['h-1.5 w-1.5 rounded-full bg-warn', collapsed ? 'absolute top-0.5 right-3' : ''].join(' ')} />
          )}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="right"
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="z-50 w-[360px] max-w-[calc(100vw-5rem)] max-h-[70vh] overflow-y-auto rounded-lg border border-edge bg-surface p-1.5 shadow-xl"
        >
          <div className="px-2 py-1.5">
            <p className="text-[13px] font-medium text-content">Merge requests waiting</p>
            <p className="text-[11px] text-subtle">
              Each opens on its git host, where it is reviewed and merged. ACEX uses the change once it is merged.
            </p>
          </div>

          {bySite(items).map(group => (
            <DropdownMenu.Group key={group.site ?? ''}>
              <DropdownMenu.Label className="flex items-center justify-between px-2 pt-2 pb-0.5 text-[10px] font-semibold uppercase tracking-widest text-subtle">
                <span>{group.site ? `Site ${group.site}` : 'No site'}</span>
                <span className="tabular-nums">{group.items.length}</span>
              </DropdownMenu.Label>
              {group.items.map(item => <Row key={item.url} item={item} />)}
            </DropdownMenu.Group>
          ))}

          {data?.truncated && (
            <p className="px-2 py-1.5 text-[11px] text-subtle">A git repository has more than are listed here.</p>
          )}

          {errors.map(error => (
            <p key={error.repository_id} className="px-2 py-1.5 text-[11px] text-warn-ink">
              <span className="text-content">{error.repository}</span> could not be asked for its merge requests: {error.error}
            </p>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
