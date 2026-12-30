import { NavLink } from 'react-router-dom'
import { activeModules } from '../../modules'
import { Navigation, useNavAccess } from '../../modules/navigation'

const TAB_CLS = ({ isActive }) => [
  'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
  isActive ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content',
].join(' ')

const SETTINGS_LINK_CLS = ({ isActive }) => [
  'flex items-center gap-2 px-2 py-1 rounded text-[12px] transition-colors',
  isActive ? 'text-brand bg-brand/10' : 'text-subtle hover:text-content hover:bg-surface-hi',
].join(' ')

// The pages that share one link in the sidebar, as tabs above the page shown.
function Tabs({ item, children }) {
  const access = useNavAccess()
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex border-b border-edge px-4 shrink-0">
        {access.tabs(item).map(tab => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={TAB_CLS}>{tab.text}</NavLink>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-auto">{children}</div>
    </div>
  )
}

// The Settings page: its pages by group on the left, the one shown on the right.
function Settings({ children }) {
  const access = useNavAccess()
  return (
    <div className="flex h-full overflow-hidden">
      <nav className="w-48 shrink-0 overflow-y-auto border-r border-edge px-2 py-3">
        <h1 className="px-2 pb-1 text-sm font-semibold text-heading">Settings</h1>
        {access.settings(Navigation.items(activeModules())).map(group => (
          <div key={group.id} className="mt-3 space-y-0.5">
            <p className="px-2 pb-0.5 text-[10px] font-semibold uppercase tracking-widest text-subtle">{group.label}</p>
            {group.items.map(({ to, text, icon: Icon }) => (
              <NavLink key={to} to={to} className={SETTINGS_LINK_CLS}>
                <Icon size={13} className="shrink-0" />
                <span className="truncate">{text}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="flex-1 min-w-0 overflow-auto">{children}</div>
    </div>
  )
}

/** A route's page inside what Navigation.shellOf found for it: tabs, the Settings page, or nothing. */
export default function PageShell({ shell, children }) {
  if (shell?.tabs) return <Tabs item={shell.tabs}>{children}</Tabs>
  if (shell?.settings) return <Settings>{children}</Settings>
  return children
}
