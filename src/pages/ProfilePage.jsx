import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, ShieldAlert } from 'lucide-react'
import { fetchMe, fetchAuthorization } from '../api/auth'
import PageHeader from '../components/ui/PageHeader'

// The modes of a group's checks: whether a permission is needed at all.
const MODES = {
  off: { label: 'Off', badge: 'bg-surface-hi text-subtle', hint: 'Not checked: everyone may do it, with or without the permission.' },
  log: { label: 'Log', badge: 'bg-warn/10 text-warn-ink', hint: 'Not refused yet: a caller without the permission is logged.' },
  enforce: { label: 'Enforced', badge: 'bg-ok/10 text-ok-ink', hint: 'Refused without the permission.' },
}

function ModeBadge({ mode }) {
  const meta = MODES[mode] ?? MODES.off
  return <span title={meta.hint} className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${meta.badge}`}>{meta.label}</span>
}

function Block({ title, children }) {
  return (
    <section>
      <h2 className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1.5">{title}</h2>
      {children}
    </section>
  )
}

// Who holds the permission among the caller's roles. A permission Keycloak puts in the token by a role made of
// permissions is given by its own name: the role it came from is not in the token.
function Held({ permission, granted }) {
  if (!granted) return <span className="text-subtle">—</span>
  const by = granted.filter(role => role !== permission)
  return (
    <span className="flex items-start gap-1 text-content">
      <Check size={13} className="text-ok-ink shrink-0 mt-px" />
      <span>{by.length ? by.join(', ') : 'in your token'}</span>
    </span>
  )
}

// The caller: who they are, what their token lets them do, and which roles give each permission: the token's roles beside every
// permission there is, grouped as the checks are, each group with the mode its checks run in.
export default function ProfilePage() {
  const me = useQuery({ queryKey: ['auth', 'me'], queryFn: fetchMe, retry: false, staleTime: 60_000 })
  const authz = useQuery({ queryKey: ['auth', 'permissions'], queryFn: fetchAuthorization, staleTime: 300_000 })
  const [onlyMine, setOnlyMine] = useState(false)

  const header = <PageHeader title="Profile" description="Who you are, what your token lets you do, and which roles give each permission" />
  if (me.error?.status === 404) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        {header}
        <p className="px-6 py-4 text-xs text-subtle">This backend is too old to tell what your token holds.</p>
      </div>
    )
  }
  const error = me.error || authz.error
  if (!me.data || !authz.data) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        {header}
        <p className={`px-6 py-4 text-xs ${error ? 'text-bad-ink' : 'text-subtle'}`}>
          {error ? `Failed to load: ${error.message}` : 'Loading…'}
        </p>
      </div>
    )
  }

  const granted = new Map(me.data.permissions.map(p => [p.name, p.granted_by]))
  const giving = new Set(me.data.permissions.flatMap(p => p.granted_by))
  const modes = authz.data.modes
  const unchecked = Object.entries(modes).filter(([, m]) => m.mode === 'off').map(([group]) => group)
  const groups = Object.keys(modes)
    .map(group => ({
      group,
      permissions: authz.data.permissions.filter(p => p.group === group && (!onlyMine || granted.has(p.name))),
    }))
    .filter(g => g.permissions.length)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {header}
      <div className="flex-1 min-h-0 flex flex-col gap-4 px-6 py-4">
        <div className="grid gap-4 md:grid-cols-3">
          <Block title="You">
            <p className="text-[13px] text-content">{me.data.name}</p>
            {me.data.subject && <p className="text-[11px] font-mono text-subtle truncate" title={me.data.subject}>{me.data.subject}</p>}
            <p className="text-[11px] text-subtle mt-1">
              You hold <span className="text-content tabular-nums">{granted.size}</span> of{' '}
              <span className="tabular-nums">{authz.data.permissions.length}</span> permissions.
            </p>
          </Block>

          <Block title="Your roles">
            {me.data.roles.length === 0 ? (
              <p className="text-[11px] text-subtle">Your token lists no roles.</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {me.data.roles.map(role => (
                  <span
                    key={role}
                    title={giving.has(role) ? undefined : 'Gives no permission'}
                    className={`px-1.5 py-0.5 rounded border text-[11px] font-mono ${
                      giving.has(role) ? 'border-edge text-content' : 'border-edge/60 text-subtle line-through decoration-subtle/50'}`}
                  >
                    {role}
                  </span>
                ))}
              </div>
            )}
          </Block>

          <Block title="Checks">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {Object.entries(modes).map(([group, m]) => (
                <span key={group} title={m.setting} className="flex items-center gap-1.5 text-[11px] text-content">
                  <span className="capitalize">{group}</span> <ModeBadge mode={m.mode} />
                </span>
              ))}
            </div>
            {unchecked.length > 0 && (
              <p className="flex items-start gap-1 text-[11px] text-subtle mt-1.5">
                <ShieldAlert size={12} className="shrink-0 mt-px" />
                Checks are off for {unchecked.join(', ')}: everyone may do what those permissions allow.
              </p>
            )}
          </Block>
        </div>

        <div className="flex-1 min-h-0 flex flex-col rounded border border-edge">
          <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-edge">
            <h2 className="text-[10px] font-semibold uppercase tracking-wider text-subtle">Permissions</h2>
            <label className="flex items-center gap-1.5 text-[11px] text-subtle cursor-pointer">
              <input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} />
              Only those you hold
            </label>
          </div>
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface text-[10px] uppercase tracking-wider text-subtle">
                <tr className="border-b border-edge">
                  <th className="text-left font-semibold px-3 py-1.5">Permission</th>
                  <th className="text-left font-semibold px-3 py-1.5">Allows to</th>
                  <th className="text-left font-semibold px-3 py-1.5">Roles of the settings</th>
                  <th className="text-left font-semibold px-3 py-1.5">You, by</th>
                </tr>
              </thead>
              {groups.map(({ group, permissions }) => (
                <tbody key={group}>
                  <tr className="bg-surface-hi/60">
                    <td colSpan={4} className="px-3 py-1">
                      <span className="flex items-center gap-2 text-[11px] font-medium text-content">
                        <span className="capitalize">{group}</span> <ModeBadge mode={modes[group].mode} />
                      </span>
                    </td>
                  </tr>
                  {permissions.map(p => (
                    <tr key={p.name} className="border-b border-edge/60 align-top">
                      <td className="px-3 py-1.5 font-mono text-content whitespace-nowrap">
                        {p.name}
                        {p.sensitive && (
                          <span title="Hands out a login, or puts commands or configuration on devices" className="ml-1.5 px-1 rounded bg-warn/10 text-warn-ink font-sans text-[10px]">
                            sensitive
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-subtle">{p.summary}</td>
                      <td className="px-3 py-1.5 text-subtle">{p.roles.length ? p.roles.join(', ') : '—'}</td>
                      <td className="px-3 py-1.5"><Held permission={p.name} granted={granted.get(p.name)} /></td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
            {groups.length === 0 && <p className="px-3 py-3 text-xs text-subtle">You hold no permission.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
