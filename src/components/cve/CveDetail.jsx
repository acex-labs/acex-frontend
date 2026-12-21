import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { CVES_KEY, fetchCve, fetchCveEvents, setCveState } from '../../api/cves'
import { FormError } from '../ui/ApiError'
import { ApplicabilityBadge, KevBadge, SeverityBadge, StateBadge } from './CveBadges'
import { ASSESSMENT } from './cve'
import { formatDate, formatDateTime } from '../../time/time'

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

// The assessments that may be valid until a date: an exception must be, a decision that the CVE does not apply may.
const DATED = { exception: true, not_applicable: false }

// What was decided about the CVE, set as a whole. Every assessment has a rationale, and an exception a date it is
// valid until. Keyed by when the state last changed, so a change made elsewhere resets it.
function StateForm({ cve }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(() => toForm(cve.state))

  const dated = form.assessment in DATED
  const save = useMutation({
    mutationFn: () => setCveState(cve.id, {
      assessment: form.assessment || null,
      rationale: form.rationale.trim() || null,
      valid_until: dated ? form.valid_until || null : null,
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CVES_KEY }),
  })

  const assessment = ASSESSMENT[form.assessment]
  const incomplete = assessment && (!form.rationale.trim() || (DATED[form.assessment] && !form.valid_until))
  const set = patch => setForm(f => ({ ...f, ...patch }))

  return (
    <form onSubmit={e => { e.preventDefault(); save.mutate() }} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={LABEL}>Assessment</span>
          <select className={INPUT} value={form.assessment} onChange={e => set({ assessment: e.target.value })}>
            <option value="">Untriaged</option>
            {Object.entries(ASSESSMENT).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {dated && (
          <label>
            <span className={LABEL}>Valid until{DATED[form.assessment] ? '' : ' (optional)'}</span>
            <input type="date" className={INPUT} value={form.valid_until} onChange={e => set({ valid_until: e.target.value })} />
          </label>
        )}
      </div>
      {assessment && <p className="text-[11px] text-subtle">{assessment.hint}</p>}
      <label className="block">
        <span className={LABEL}>{assessment ? assessment.rationale : 'Rationale (optional)'}</span>
        <textarea rows={3} className={INPUT} value={form.rationale} onChange={e => set({ rationale: e.target.value })} />
      </label>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={incomplete || save.isPending}
          className="px-3 py-1 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 disabled:opacity-50"
        >
          Save
        </button>
        <FormError error={save.error} className="text-[11px] text-bad-ink" />
        {cve.state.updated_by && (
          <span className="ml-auto text-[11px] text-subtle">
            {cve.state.updated_by} · {formatDateTime(cve.state.updated_at)}
          </span>
        )}
      </div>
    </form>
  )
}

function toForm(state) {
  return {
    assessment: state?.assessment ?? '',
    valid_until: state?.valid_until ?? '',
    rationale: state?.rationale ?? '',
  }
}

// One CVE: what NVD says, which assets it concerns, what was decided and what happened to it.
export default function CveDetail({ id }) {
  const { data: cve, isLoading, isError } = useQuery({ queryKey: [...CVES_KEY, id], queryFn: () => fetchCve(id) })
  const { data: events } = useQuery({ queryKey: [...CVES_KEY, id, 'events'], queryFn: () => fetchCveEvents(id) })

  if (isLoading) return <p className="text-xs text-subtle">Loading…</p>
  if (isError || !cve) return <p className="text-xs text-bad-ink">Could not load the CVE.</p>

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <ApplicabilityBadge applicability={cve.applicability} affected={cve.affected_assets} />
        <SeverityBadge severity={cve.base_severity} score={cve.cvss_score} />
        <KevBadge added={cve.kev_added} />
        <StateBadge handling={cve.handling} state={cve.state} resolved={cve.resolved} expired={cve.expired} />
      </div>
      {cve.expired && !cve.resolved && (
        <div className="rounded border border-bad/30 bg-bad/5 p-3 text-xs text-content">
          The {ASSESSMENT[cve.state.assessment]?.label.toLowerCase() ?? 'decision'} was valid until{' '}
          {formatDate(cve.state.valid_until)}
          {cve.backlog
            ? ', so this is in the backlog. Set a new date to extend it, or assess it for remediation.'
            : '. Review the decision and set a new date.'}
        </div>
      )}
      {cve.handling === 'updated' && (
        <div className="rounded border border-warn/30 bg-warn/5 p-3 text-xs text-content">
          NVD changed this CVE after it was assessed; the history says what changed. Look at the assessment again and
          save it, changed or not.
        </div>
      )}
      <p className="text-xs text-content leading-relaxed">{cve.description ?? 'No description.'}</p>

      {cve.kev_added && (
        <div className="rounded border border-bad/30 bg-bad/5 p-3 text-xs text-content">
          Exploited in the wild according to CISA since {formatDate(cve.kev_added)}
          {cve.kev_due && <>, action due {formatDate(cve.kev_due)}</>}.
          {cve.kev_action && <p className="mt-1 text-subtle">{cve.kev_action}</p>}
        </div>
      )}

      <Section title="Handling">
        <StateForm key={cve.state.updated_at ?? 'new'} cve={cve} />
      </Section>

      <Section title={`Assets (${cve.assets.filter(a => a.applicability === 'affected').length} affected of ${cve.assets.length})`}>
        {cve.assets.length === 0 ? (
          <p className="text-xs text-subtle">No asset runs a platform the CVE names.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto">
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
          </div>
        )}
      </Section>

      <Section title="Details">
        <dl className="grid grid-cols-2 gap-3">
          <Fact label="Published">{formatDate(cve.published)}</Fact>
          <Fact label="Modified">{formatDate(cve.last_modified)}</Fact>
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
                  {e.source === 'audit' ? 'Decision' : 'Observed'} · {e.actor} · {formatDateTime(e.at)}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </>
  )
}
