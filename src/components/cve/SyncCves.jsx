import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ChevronDown, RefreshCw } from 'lucide-react'
import { CVES_KEY, fetchCveTargets, syncCves } from '../../api/cves'
import { fetchJob, fetchJobs } from '../../api/workers'
import JobStateBadge from '../jobs/JobStateBadge'
import { formatDateTime } from '../../time/time'
import { timeAgo } from './cve'

const SYNC_JOB_KEY = [...CVES_KEY, 'sync-job']
const UNFINISHED = ['scheduled', 'queued', 'running']

// Loads CVEs from NVD for the platforms the inventory runs, until there is a scheduler to do it: the button starts a
// sync, or shows the one under way, and the list is read again when it is done. Beside it, when the CVEs were last
// brought up to date, and on request what they are loaded for.
export default function SyncCves() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const { data: targets } = useQuery({ queryKey: [...CVES_KEY, 'targets'], queryFn: fetchCveTargets })
  const { data: jobs } = useQuery({
    queryKey: SYNC_JOB_KEY,
    queryFn: () => fetchJobs({ type: 'acex.cve.sync', limit: 1 }),
    refetchInterval: query => (UNFINISHED.includes(query.state.data?.items?.[0]?.state) ? 3000 : false),
  })
  const job = jobs?.items?.[0]
  const running = UNFINISHED.includes(job?.state)
  const failed = job?.state === 'failed'

  // The list leaves a job's error out, so it is read from the failed job itself.
  const { data: failure } = useQuery({
    queryKey: [...CVES_KEY, 'sync-failure', job?.id],
    queryFn: () => fetchJob(job.id),
    enabled: failed,
  })

  const sync = useMutation({
    mutationFn: syncCves,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SYNC_JOB_KEY }),
  })

  // When a sync this page watched finishes, everything read about CVEs is read again.
  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && !running) queryClient.invalidateQueries({ queryKey: CVES_KEY })
    wasRunning.current = running
  }, [running, queryClient])

  // The CVEs are as current as the product synced longest ago; never, if one has not been.
  const synced = targets?.map(t => t.last_synced) ?? []
  const oldest = synced.includes(null) ? null : synced.sort()[0]

  return (
    <div className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex items-center gap-1 text-[11px] text-subtle hover:text-content"
        title="What CVEs are loaded for"
      >
        {targets?.length ? `Updated ${timeAgo(oldest)}` : 'No platforms to load CVEs for'}
        <ChevronDown size={12} />
      </button>
      {job && running && <JobStateBadge state={job.state} />}
      {failed && (
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="text-[11px] text-bad-ink hover:underline"
          title={job.finished_at ? `Failed ${formatDateTime(job.finished_at)}` : undefined}
        >
          Last load failed{job.finished_at && ` ${timeAgo(job.finished_at)}`}
        </button>
      )}
      <button
        type="button"
        onClick={() => sync.mutate()}
        disabled={running || sync.isPending || !targets?.length}
        className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 disabled:opacity-50 transition-colors"
      >
        <RefreshCw size={12} className={running ? 'animate-spin' : ''} />
        {running ? 'Loading CVEs…' : 'Load CVEs'}
      </button>
      {sync.isError && <span className="text-[11px] text-bad-ink">{sync.error.message}</span>}

      {open && (
        <div className="absolute right-0 top-full mt-2 z-30 w-[28rem] rounded-lg border border-edge bg-surface shadow-xl p-3">
          {failed && (
            <div className="mb-3 rounded border border-bad/30 bg-bad/10 p-2 text-[11px]">
              <p className="font-semibold text-bad-ink">
                Last load failed{job.finished_at && ` ${formatDateTime(job.finished_at)}`}
              </p>
              {failure?.error && (
                <pre className="mt-1 max-h-28 overflow-auto font-mono whitespace-pre-wrap break-all text-content">
                  {failure.error}
                </pre>
              )}
              <p className="mt-1 text-subtle">
                {synced.some(Boolean) && 'Products it had finished keep their update time, in the table below. '}
                <Link to={`/activity/jobs/${job.id}`} onClick={() => setOpen(false)} className="text-brand hover:underline">Open the job</Link>
              </p>
            </div>
          )}
          <p className="text-[11px] text-subtle mb-2">
            CVEs are loaded from NVD for the operating systems the nodes run, and the products added under{' '}
            <Link to="/vulnerabilities/settings" onClick={() => setOpen(false)} className="text-brand hover:underline">Settings</Link>:
            every CVE the first time, after that what NVD changed.
          </p>
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-subtle text-left">
                <th className="font-semibold py-1">Platform</th>
                <th className="font-semibold py-1">Assets</th>
                <th className="font-semibold py-1">Versions</th>
                <th className="font-semibold py-1">Updated</th>
              </tr>
            </thead>
            <tbody>
              {(targets ?? []).map(t => (
                <tr key={t.cpe} className="border-t border-edge/60">
                  <td className="py-1 font-mono text-content" title={t.cpe}>{t.cpe.split(':').slice(3).join(':')}</td>
                  <td className="py-1 tabular-nums">{t.source === 'manual' ? '—' : t.assets}</td>
                  <td className="py-1 text-subtle" title={t.os_versions.join(', ')}>{t.os_versions.length}</td>
                  <td className="py-1 text-subtle">{timeAgo(t.last_synced)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
