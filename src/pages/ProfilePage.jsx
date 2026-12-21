import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Check, ExternalLink, ShieldAlert } from 'lucide-react'
import { fetchMe, fetchAuthorization } from '../api/auth'
import { useAuth } from '../auth/AuthContext'
import { useTheme } from '../context/ThemeContext'
import PageHeader from '../components/ui/PageHeader'
import {
  BROWSER_ZONE, formatDateTime, setTimeZonePreference, timeZonePreference, timeZones,
} from '../time/time'

const TABS = [
  { key: 'profile', label: 'Profile' },
  { key: 'preferences', label: 'Preferences' },
  { key: 'permissions', label: 'Permissions' },
]

// The modes of a group's checks: whether a permission is needed at all.
const MODES = {
  off: { label: 'Off', badge: 'bg-surface-hi text-subtle', hint: 'Not checked: everyone may do it, with or without the permission.' },
  log: { label: 'Log', badge: 'bg-warn/10 text-warn-ink', hint: 'Not refused yet: a caller without the permission is logged.' },
  enforce: { label: 'Enforced', badge: 'bg-ok/10 text-ok-ink', hint: 'Refused without the permission.' },
}

const SHOWN = [
  { key: 'all', label: 'All' },
  { key: 'held', label: 'Held' },
  { key: 'missing', label: 'Not held' },
]

const THEMES = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
]

// Where a grant holds: everywhere, or the devices its scope names ("region north · role access").
const scopeText = scope =>
  scope ? Object.entries(scope).map(([dimension, value]) => `${dimension} ${value}`).join(' · ') : 'everywhere'

function Block({ title, children }) {
  return (
    <section>
      <h2 className="text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1.5">{title}</h2>
      {children}
    </section>
  )
}

function Fact({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 border-b border-edge last:border-0">
      <span className="text-[13px] text-subtle">{label}</span>
      <span className="text-[13px] text-content text-right min-w-0 truncate">{children ?? '—'}</span>
    </div>
  )
}

function Choices({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded border border-edge p-0.5">
      {options.map(o => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`px-2.5 py-1 rounded text-[12px] transition-colors ${
            value === o.key ? 'bg-brand/15 text-brand' : 'text-subtle hover:text-content'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ModeBadge({ mode }) {
  const meta = MODES[mode] ?? MODES.off
  return <span title={meta.hint} className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${meta.badge}`}>{meta.label}</span>
}

// Who the person is, as the identity provider says; changed there, not here.
function ProfileTab({ me }) {
  const { user } = useAuth()
  const profile = user?.profile ?? {}
  const name = [profile.given_name, profile.family_name].filter(Boolean).join(' ') || profile.name
  return (
    <div className="max-w-xl">
      <div className="rounded border border-edge px-4">
        <Fact label="Name">{name}</Fact>
        <Fact label="User name">{profile.preferred_username ?? me?.name}</Fact>
        <Fact label="Email">{profile.email}</Fact>
        <Fact label="Subject"><span className="font-mono text-[12px]" title={profile.sub ?? me?.subject}>{profile.sub ?? me?.subject}</span></Fact>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-subtle">
        Your name, email and password are kept by the identity provider.
        {profile.iss && (
          <>
            {' '}
            <a href={`${profile.iss}/account`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline hover:text-content">
              Manage your account <ExternalLink size={11} />
            </a>
          </>
        )}
      </p>
    </div>
  )
}

// How this browser shows things for the person: kept in the browser, not with the account.
function PreferencesTab() {
  const { mode, setMode } = useTheme()
  const [zone, setZone] = useState(timeZonePreference() ?? '')
  const choose = value => {
    setTimeZonePreference(value)
    setZone(value)
  }
  return (
    <div className="max-w-xl flex flex-col gap-5">
      <Block title="Time zone">
        <select
          value={zone}
          onChange={e => choose(e.target.value)}
          className="w-full max-w-sm bg-surface border border-edge rounded px-2 py-1.5 text-[13px] text-content"
        >
          <option value="">Browser ({BROWSER_ZONE})</option>
          {timeZones().map(z => <option key={z} value={z}>{z}</option>)}
        </select>
        <p className="mt-1.5 text-[11px] text-subtle">
          Times are shown in it, as now: <span className="font-mono text-content">{formatDateTime(new Date())}</span>
        </p>
      </Block>
      <Block title="Theme">
        <Choices options={THEMES} value={mode} onChange={setMode} />
      </Block>
      <p className="text-[11px] text-subtle">Kept in this browser.</p>
    </div>
  )
}

// What the token holds beside every permission there is, grouped as the checks are, each group in the mode its
// checks run in; each permission held with the roles that give it and where.
function PermissionsTab({ me, authz }) {
  const [shown, setShown] = useState('all')
  const granted = new Map(me.permissions.map(p => [p.name, p.grants]))
  const giving = new Set(me.permissions.flatMap(p => p.grants.map(g => g.role)))
  const modes = authz.modes
  const unchecked = Object.entries(modes).filter(([, m]) => m.mode === 'off').map(([group]) => group)
  const wanted = p => shown === 'all' || (shown === 'held') === granted.has(p.name)
  const groups = Object.keys(modes)
    .map(group => ({ group, permissions: authz.permissions.filter(p => p.group === group && wanted(p)) }))
    .filter(g => g.permissions.length)

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Block title="Held">
          <p className="text-[13px] text-content">
            <span className="tabular-nums">{granted.size}</span> of <span className="tabular-nums">{authz.permissions.length}</span> permissions
          </p>
        </Block>

        <Block title="Your roles">
          {me.roles.length === 0 ? (
            <p className="text-[11px] text-subtle">Your token lists no roles.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {me.roles.map(role => {
                const gives = giving.has(role)
                const limited = !gives && role.includes('@')
                return (
                  <span
                    key={role}
                    title={gives ? undefined : limited
                      ? `Limited to ${role.split('@')[1]}. Limited roles are not applied yet, so it gives nothing.`
                      : 'Gives no permission'}
                    className={`px-1.5 py-0.5 rounded border text-[11px] font-mono ${
                      gives ? 'border-edge text-content' : 'border-edge/60 text-subtle line-through decoration-subtle/50'}`}
                  >
                    {role}
                  </span>
                )
              })}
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
          <Choices options={SHOWN} value={shown} onChange={setShown} />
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
                {permissions.map(p => {
                  const grants = granted.get(p.name)
                  return (
                    <tr key={p.name} className={`border-b border-edge/60 align-top ${grants ? '' : 'opacity-60'}`}>
                      <td className="px-3 py-1.5 font-mono text-content whitespace-nowrap">
                        {p.name}
                        {p.machine && (
                          <span title="Only machines do this: send in what they observed, or get a login to the infrastructure" className="ml-1.5 px-1 rounded bg-surface-hi text-subtle font-sans text-[10px]">
                            machine
                          </span>
                        )}
                        {p.sensitive && (
                          <span title="Hands out a login, or puts commands or configuration on devices" className="ml-1.5 px-1 rounded bg-warn/10 text-warn-ink font-sans text-[10px]">
                            sensitive
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-subtle">{p.summary}</td>
                      <td className="px-3 py-1.5 text-subtle">{p.roles.length ? p.roles.join(', ') : '—'}</td>
                      <td className="px-3 py-1.5">
                        {grants ? (
                          <ul className="flex flex-col gap-0.5">
                            {grants.map(g => (
                              <li key={g.role} className="flex items-start gap-1 text-content">
                                <Check size={13} className="text-ok-ink shrink-0 mt-px" />
                                {/* A permission Keycloak puts in the token by a role made of permissions is given by its own name. */}
                                <span>
                                  {g.role === p.name ? 'in your token' : g.role}
                                  <span className="text-subtle"> · {scopeText(g.scope)}</span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-subtle">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            ))}
          </table>
          {groups.length === 0 && (
            <p className="px-3 py-3 text-xs text-subtle">{shown === 'held' ? 'You hold no permission.' : 'You hold every permission.'}</p>
          )}
        </div>
      </div>
    </div>
  )
}

// The person: who they are, how they want things shown, and what their token lets them do.
export default function ProfilePage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : 'profile'
  const me = useQuery({ queryKey: ['auth', 'me'], queryFn: fetchMe, retry: false, staleTime: 60_000 })
  const authz = useQuery({
    queryKey: ['auth', 'permissions'], queryFn: fetchAuthorization, staleTime: 300_000, enabled: tab === 'permissions',
  })

  let permissions
  if (me.error?.status === 404) {
    permissions = <p className="text-xs text-subtle">This backend is too old to tell what your token holds.</p>
  } else if (!me.data || !authz.data) {
    const error = me.error || authz.error
    permissions = <p className={`text-xs ${error ? 'text-bad-ink' : 'text-subtle'}`}>{error ? `Failed to load: ${error.message}` : 'Loading…'}</p>
  } else {
    permissions = <PermissionsTab me={me.data} authz={authz.data} />
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader title="Profile" description="Who you are, how you want things shown, and what your token lets you do" />
      <div className="flex border-b border-edge px-4 shrink-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setParams(key === 'profile' ? {} : { tab: key })}
            className={[
              'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
              tab === key ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={`flex-1 min-h-0 px-6 py-4 flex flex-col ${tab === 'permissions' ? '' : 'overflow-auto'}`}>
        {tab === 'profile' && <ProfileTab me={me.data} />}
        {tab === 'preferences' && <PreferencesTab />}
        {tab === 'permissions' && permissions}
      </div>
    </div>
  )
}
