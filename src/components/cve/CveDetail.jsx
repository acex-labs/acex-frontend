import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { CVES_KEY, fetchCve, fetchCveEvents, setCveState } from '../../api/cves'
import { formatTime } from '../jobs/jobs'
import { FormError } from '../ui/ApiError'
import { ApplicabilityBadge, KevBadge, SeverityBadge, StateBadge } from './CveBadges'
import { ASSESSMENT, STATUS, formatDay } from './cve'

const LABEL = 'block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1'
const INPUT = 'w-full bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content outline-none focus:border-brand/50'

function Section({ title, children }) {
  return (
    <section>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-subtle mb-2">{title}</h3>
      {children}
    </section>
  )
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-subtle">{label}</dt>
      <dd className="text-xs text-content break-words">{children || '—'}</dd>
    </div>
  )
}

// What was decided about the CVE, set as a whole. An assessment comes with acknowledging, and an exception needs a
// date by which it is looked at again. Keyed by when the state last changed, so a change made elsewhere resets it.
function StateForm({ cve }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(() => toForm(cve.state))

  const save = useMutation({
    mutationFn: () => setCveState(cve.id, {
      status: form.status,
      assessment: form.status === 'acknowledged' ? form.assessment || null : null,
      review_by: form.status === 'acknowledged' ? form.review_by || null : null,
      comment: form.comment || null,
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CVES_KEY }),
  })

  const acknowledging = form.status === 'acknowledged'
  const incomplete = acknowledging && (!form.assessment || (form.assessment === 'exception' && !form.review_by))
  const set = patch => setForm(f => ({ ...f, ...patch }))

  return (
    <form onSubmit={e => { e.preventDefault(); save.mutate() }} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={LABEL}>Status</span>
          <select className={INPUT} value={form.status} onChange={e => set({ status: e.target.value })}>
            {Object.entries(STATUS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {acknowledging && (
          <label>
            <span className={LABEL}>Assessment</span>
            <select className={INPUT} value={form.assessment} onChange={e => set({ assessment: e.target.value })}>
              <option value="">Choose…</option>
              {Object.entries(ASSESSMENT).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        )}
      </div>
      {acknowledging && form.assessment && <p className="text-[11px] text-subtle">{ASSESSMENT[form.assessment].hint}</p>}
      {acknowledging && (
        <label className="block">
          <span className={LABEL}>Review by{form.assessment === 'exception' ? '' : ' (optional)'}</span>
          <input type="date" className={INPUT} value={form.review_by} onChange={e => set({ review_by: e.target.value })} />
        </label>
      )}
      <label className="block">
        <span className={LABEL}>Comment</span>
        <textarea rows={2} className={INPUT} value={form.comment} onChange={e => set({ comment: e.target.value })} />
      </label>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={incomplete || save.isPending}
          className="px-3 py-1 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 disabled:opacity-50"
        >
          Save
        </button>
        <FormError error={save.error} className="text-[11px] text-red-400" />
        {cve.state.updated_by && (
          <span className="ml-auto text-[11px] text-subtle">
            {cve.state.updated_by} · {formatTime(cve.state.updated_at)}
          </span>
        )}
      </div>
    </form>
  )
}

function toForm(state) {
  return {
    status: state?.status ?? 'new',
    assessment: state?.assessment ?? '',
    review_by: state?.review_by ?? '',
    comment: state?.comment ?? '',
  }
}

// One CVE: what NVD says, which assets it concerns, what was decided and what happened to it.
export default function CveDetail({ id }) {
  const { data: cve, isLoading, isError } = useQuery({ queryKey: [...CVES_KEY, id], queryFn: () => fetchCve(id) })
  const { data: events } = useQuery({ queryKey: [...CVES_KEY, id, 'events'], queryFn: () => fetchCveEvents(id) })

  if (isLoading) return <p className="text-xs text-subtle">Loading…</p>
  if (isError || !cve) return <p className="text-xs text-red-400">Could not load the CVE.</p>

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <ApplicabilityBadge applicability={cve.applicability} affected={cve.affected_assets} />
        <SeverityBadge severity={cve.base_severity} score={cve.cvss_score} />
        <KevBadge added={cve.kev_added} />
        <StateBadge state={cve.state} resolved={cve.resolved} overdue={cve.overdue} />
      </div>
      {cve.overdue && !cve.resolved && (
        <div className="rounded border border-red-500/30 bg-red-500/5 p-3 text-xs text-content">
          The review date {formatDay(cve.state.review_by)} has passed
          {cve.backlog && cve.state.assessment !== 'remediate'
            ? ', so this is in the backlog. Set a new date to extend the decision, or acknowledge it for remediation.'
            : '. Review the decision and set a new date.'}
        </div>
      )}
      <p className="text-xs text-content leading-relaxed">{cve.description ?? 'No description.'}</p>

      {cve.kev_added && (
        <div className="rounded border border-red-500/30 bg-red-500/5 p-3 text-xs text-content">
          Exploited in the wild according to CISA since {formatDay(cve.kev_added)}
          {cve.kev_due && <>, action due {formatDay(cve.kev_due)}</>}.
          {cve.kev_action && <p className="mt-1 text-subtle">{cve.kev_action}</p>}
        </div>
      )}

      <Section title="Handling">
        <StateForm key={cve.state.updated_at ?? 'new'} cve={cve} />
      </Section>

      <Section title={`Assets (${cve.assets.length})`}>
        {cve.assets.length === 0 ? (
          <p className="text-xs text-subtle">No asset runs a platform the CVE names.</p>
        ) : (
          <table className="w-full text-xs">
            <tbody>
              {cve.assets.map(a => (
                <tr key={`${a.node_id}:${a.asset_id}`} className="border-b border-edge/60">
                  <td className="py-1.5 pr-2">
                    <Link to={`/network/nodes/${a.node_id}`} className="font-medium text-content hover:text-brand">
                      {a.hostname ?? `Node ${a.node_id}`}
                    </Link>
                  </td>
                  <td className="py-1.5 pr-2 text-subtle">{a.site ?? '—'}</td>
                  <td className="py-1.5 pr-2 text-subtle">{a.hardware_model}</td>
                  <td className="py-1.5 pr-2 font-mono">{a.os_version ?? <span className="font-sans text-subtle">unknown</span>}</td>
                  <td className="py-1.5 text-right"><ApplicabilityBadge applicability={a.applicability} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Details">
        <dl className="grid grid-cols-2 gap-3">
          <Fact label="Published">{formatDay(cve.published)}</Fact>
          <Fact label="Modified">{formatDay(cve.last_modified)}</Fact>
          <Fact label="NVD status">{cve.vuln_status}</Fact>
          <Fact label={`CVSS ${cve.cvss_version ?? ''}`}>
            {cve.cvss_vector && <span className="font-mono text-[11px]">{cve.cvss_vector}</span>}
          </Fact>
          <Fact label="Weaknesses">{cve.cwes.join(', ')}</Fact>
        </dl>
      </Section>

      {cve.references.length > 0 && (
        <Section title="References">
          <ul className="space-y-1">
            {cve.references.map(r => (
              <li key={r.url} className="text-xs">
                <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline break-all">
                  <ExternalLink size={11} className="shrink-0" />
                  {r.url}
                </a>
                {r.tags.length > 0 && <span className="ml-1.5 text-[10px] text-subtle">{r.tags.join(', ')}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="History">
        {!events?.length ? (
          <p className="text-xs text-subtle">Nothing has happened yet.</p>
        ) : (
          <ol className="space-y-2">
            {events.map(e => (
              <li key={`${e.source}:${e.id}`} className="text-xs">
                <div className={e.source === 'audit' ? 'text-content' : 'text-subtle'}>{e.message}</div>
                <div className="text-[10px] text-subtle">
                  {e.source === 'audit' ? 'Decision' : 'Observed'} · {e.actor} · {formatTime(e.at)}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </>
  )
}
