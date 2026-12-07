import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchUsage } from '../../api/audit'
import { useQueryParams } from '../../hooks/useQueryParams'
import PageHeader from '../../components/ui/PageHeader'

// How much ACEX is used, as numbers: who used it is never part of what the backend answers.
const DEFAULTS = { days: 30 }
const PERIODS = [7, 30, 90]

// The start of the first day of the period, in UTC as the days of the figures are.
function startOf(days) {
  const from = new Date()
  from.setUTCHours(0, 0, 0, 0)
  from.setUTCDate(from.getUTCDate() - (days - 1))
  return from.toISOString()
}

const dayText = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })

function Section({ title, note, children }) {
  return (
    <section className="rounded-lg border border-edge bg-surface p-4 min-w-0">
      <h2 className="text-xs font-semibold text-heading">{title}</h2>
      {note && <p className="mt-1 text-[11px] text-subtle">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Figure({ label, value }) {
  return (
    <div className="rounded-lg border border-edge bg-surface px-4 py-3">
      <p className="text-[11px] text-subtle">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold text-heading">{value}</p>
    </div>
  )
}

// One column for each day. The day under the pointer, or the one in focus, is written above the columns.
function DailyColumns({ days }) {
  const [at, setAt] = useState(null)
  const most = Math.max(1, ...days.map(d => d.users))
  const shown = days[at] ?? null

  return (
    <div>
      <p className="h-4 text-[11px] text-subtle" aria-live="polite">
        {shown ? <><span className="font-semibold text-content">{shown.users}</span> on {dayText(shown.start)}</> : `At most ${Math.max(0, ...days.map(d => d.users))} in a day`}
      </p>
      <div className="mt-1 flex h-32 items-end gap-[2px] border-b border-edge" onMouseLeave={() => setAt(null)}>
        {days.map((d, i) => (
          <div
            key={d.start}
            tabIndex={0}
            aria-label={`${dayText(d.start)}: ${d.users} users`}
            onMouseEnter={() => setAt(i)}
            onFocus={() => setAt(i)}
            onBlur={() => setAt(null)}
            className="flex h-full flex-1 min-w-0 max-w-8 items-end hover:bg-surface-hi focus:bg-surface-hi focus:outline-none"
          >
            <div className="w-full rounded-t bg-brand" style={{ height: `${(d.users / most) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-subtle">
        <span>{days.length > 0 && dayText(days[0].start)}</span>
        <span>{days.length > 1 && dayText(days[days.length - 1].start)}</span>
      </div>
    </div>
  )
}

// A list with the most first, each with a line as long as its share of the largest.
function Ranked({ rows, unit, empty }) {
  if (!rows.length) return <p className="text-xs text-subtle">{empty}</p>
  const most = rows[0].count
  return (
    <table className="w-full table-fixed text-xs">
      <colgroup><col /><col className="w-16" /></colgroup>
      <thead className="sr-only">
        <tr><th>Name</th><th>{unit}</th></tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key}>
            <td className="py-1 pr-3">
              <p className="break-words font-mono text-content">{r.key}</p>
              <div className="mt-1 h-1 rounded-r bg-brand" style={{ width: `${(r.count / most) * 100}%` }} />
            </td>
            <td className="py-1 text-right align-top tabular-nums text-content">{r.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function UsagePage() {
  const [params, setParams] = useQueryParams(DEFAULTS)
  const days = PERIODS.includes(Number(params.days)) ? Number(params.days) : DEFAULTS.days
  const { data, isLoading, error } = useQuery({
    queryKey: ['audit-usage', days],
    queryFn: () => fetchUsage(startOf(days)),
    placeholderData: keepPreviousData,
    retry: (count, err) => ![403, 404].includes(err?.status) && count < 2,
  })

  const period = (
    <select
      aria-label="Period"
      value={days}
      onChange={e => setParams({ days: Number(e.target.value) })}
      className="rounded border border-edge bg-surface px-2 py-1 text-xs text-content"
    >
      {PERIODS.map(n => <option key={n} value={n}>Last {n} days</option>)}
    </select>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader title="Usage" description="How much ACEX is used, without who used it. Days and weeks are in UTC." actions={period} />
      <div className="flex-1 overflow-auto p-6 space-y-4">
        {error?.status === 403 && <p className="text-xs text-subtle">Reading the usage statistics needs the permission audit.read.</p>}
        {error?.status === 404 && <p className="text-xs text-subtle">This installation keeps no usage statistics.</p>}
        {error && ![403, 404].includes(error.status) && <p className="text-xs text-red-400">Could not load the usage statistics.</p>}
        {isLoading && <p className="text-xs text-subtle">Loading…</p>}
        {data && !error && <Usage data={data} />}
      </div>
    </div>
  )
}

function Usage({ data }) {
  const { users_per_day: perDay, users_per_week: perWeek } = data
  return (
    <>
      {data.users_counted ? (
        <>
          <div className="grid grid-cols-2 gap-4 max-w-md">
            <Figure label="Active users today" value={perDay.at(-1)?.users ?? 0} />
            <Figure label="Active users this week" value={perWeek.at(-1)?.users ?? 0} />
          </div>
          <div className="grid gap-4 lg:grid-cols-[3fr_1fr]">
            <Section title="Active users per day"><DailyColumns days={perDay} /></Section>
            <Section title="Active users per week">
              <table className="w-full text-xs">
                <colgroup><col /><col className="w-16" /></colgroup>
      <thead className="sr-only"><tr><th>Week from</th><th>Users</th></tr></thead>
                <tbody>
                  {[...perWeek].reverse().map(w => (
                    <tr key={w.start} className="border-b border-edge/70 last:border-0">
                      <td className="py-1 text-subtle">From {dayText(w.start)}</td>
                      <td className="py-1 text-right tabular-nums text-content">{w.users}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          </div>
        </>
      ) : (
        <p className="text-xs text-subtle">This installation records nothing about who, so there are no numbers of users.</p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Most visited pages" note={!data.clicks && data.pages.length > 0 && 'The click trail is off now: these are from when it was on.'}>
          <Ranked
            unit="Views"
            rows={data.pages.map(p => ({ key: p.page, count: p.views }))}
            empty={data.clicks ? 'No pages were visited in this period.' : 'There are no page figures: the click trail is off. ACEX_AUDIT_CLICKS switches it on.'}
          />
        </Section>
        <Section title="Most used functions" note={!data.changes && data.functions.length > 0 && 'Recording of changes is off now: these are from when it was on.'}>
          <Ranked
            unit="Calls"
            rows={data.functions.map(f => ({ key: `${f.method} ${f.route.replace('/api/v1', '')}`, count: f.count }))}
            empty={data.changes ? 'Nothing was changed or run in this period.' : 'There are no function figures: changes are not recorded. ACEX_AUDIT_CHANGES switches it on.'}
          />
        </Section>
      </div>
    </>
  )
}
