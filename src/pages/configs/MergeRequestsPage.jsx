import { ExternalLink } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import { formatAge } from '../../components/config/time'
import { bySite, useOpenMergeRequests } from '../../components/mergeRequests/useOpenMergeRequests'
import { formatDateTime } from '../../time/time'

function Row({ item }) {
  const from = item.sent_by ? `sent by ${item.sent_by}` : item.author ? `opened by ${item.author}` : null
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer"
      className="group flex items-start gap-3 px-3 py-2 border-b border-edge last:border-0 hover:bg-surface-hi transition-colors"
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
      <ExternalLink size={12} className="mt-1 shrink-0 text-subtle group-hover:text-brand" />
    </a>
  )
}

/** The merge requests that wait, by site, each a link to the git host where it is reviewed and merged. */
export default function MergeRequestsPage() {
  const { data, isLoading, error } = useOpenMergeRequests()
  const items = data?.items ?? []
  const errors = data?.errors ?? []

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Merge Requests"
        description="Waiting to be merged. Each opens on its git host, where it is reviewed and merged; ACEX uses the change once it is merged."
      />
      <div className="flex-1 overflow-auto p-6 space-y-4 max-w-4xl">
        {isLoading && <p className="text-[11px] text-subtle">Loading…</p>}
        {error && <p className="text-[11px] text-bad-ink">The merge requests could not be listed.</p>}
        {data && items.length === 0 && errors.length === 0 && (
          <p className="text-[11px] text-subtle">No merge requests are waiting.</p>
        )}

        {errors.map(e => (
          <p key={e.repository_id} className="text-[11px] text-warn-ink">
            <span className="text-content">{e.repository}</span> could not be asked for its merge requests: {e.error}
          </p>
        ))}

        {bySite(items).map(group => (
          <section key={group.site ?? ''}>
            <h2 className="flex items-center justify-between pb-1 text-[10px] font-semibold uppercase tracking-widest text-subtle">
              <span>{group.site ? `Site ${group.site}` : 'No site'}</span>
              <span className="tabular-nums">{group.items.length}</span>
            </h2>
            <div className="rounded border border-edge bg-surface">
              {group.items.map(item => <Row key={item.url} item={item} />)}
            </div>
          </section>
        ))}

        {data?.truncated && (
          <p className="text-[11px] text-subtle">A git repository has more than are listed here.</p>
        )}
      </div>
    </div>
  )
}
