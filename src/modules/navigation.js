import { useQuery } from '@tanstack/react-query'
import { Boxes, PenLine, Zap, Eye, ShieldCheck } from 'lucide-react'
import { usePermissions } from '../auth/usePermissions'
import { fetchUsageAccess } from '../api/audit'

/**
 * Where the sidebar shows what the modules offer. Each nav item names its `section`; the sections and their order
 * are decided here, so a module adds links to a section rather than a section of its own.
 *
 * Nav item: { to, text, icon, section, end?, needs?, permission?, badge?, group?, tabs? }
 *   section     a section below, 'settings' (on the Settings page, under `group`) or 'footer' (above the user)
 *   tabs        [{ to, text, end?, needs?, permission? }]: one link for several pages, shown as tabs above them
 *   badge       a count the sidebar shows next to the link, such as 'mergeRequests'
 *   needs       shown only when the sidebar finds it offered, such as 'usage'
 *   permission  shown only to those who may do what it allows, such as 'ai.agents.read'
 */
export class Navigation {
  static SECTIONS = [
    { id: 'inventory',  label: 'Inventory',  icon: Boxes },
    { id: 'authoring',  label: 'Authoring',  icon: PenLine },
    { id: 'operations', label: 'Operations', icon: Zap },
    { id: 'observe',    label: 'Observe',    icon: Eye },
    { id: 'policy',     label: 'Policy',     icon: ShieldCheck },
  ]

  static SETTINGS_GROUPS = [
    { id: 'connections', label: 'Connections' },
    { id: 'collectors',  label: 'Collectors' },
    { id: 'catalog',     label: 'Catalog' },
    { id: 'features',    label: 'Features' },
  ]

  static items(modules) {
    return modules.flatMap(m => m.nav ?? [])
  }

  static matches(entry, pathname) {
    return entry.end ? pathname === entry.to : pathname === entry.to || pathname.startsWith(`${entry.to}/`)
  }

  static isActive(item, pathname) {
    return (item.tabs ?? [item]).some(entry => Navigation.matches(entry, pathname))
  }

  /** What a route's page is shown inside: the tabs of the link it is a tab of, or the Settings page. Detail pages get neither. */
  static shellOf(path, items) {
    const page = path.replace(/\/:[^/]+\?$/, '')
    const tabbed = items.find(item => item.tabs?.some(tab => tab.to === page))
    if (tabbed) return { tabs: tabbed }
    if (items.some(item => item.section === 'settings' && item.to === page)) return { settings: true }
    return null
  }
}

/** Which links and tabs the signed-in person is shown. */
export class NavAccess {
  constructor(offered, can) {
    this.offered = offered
    this.can = can
  }

  allowed(entry) {
    return (!entry.needs || this.offered[entry.needs]) && (!entry.permission || this.can(entry.permission))
  }

  tabs(item) {
    return (item.tabs ?? []).filter(tab => this.allowed(tab))
  }

  visible(item) {
    return this.allowed(item) && (!item.tabs || this.tabs(item).length > 0)
  }

  /** Where the link leads: its first tab the person is shown, or its own page. */
  target(item) {
    return item.tabs ? this.tabs(item)[0].to : item.to
  }

  /** The Settings page's groups with the links shown in each, by name; groups without any left out. */
  settings(items) {
    return Navigation.SETTINGS_GROUPS
      .map(group => ({
        ...group,
        items: items
          .filter(item => item.section === 'settings' && item.group === group.id && this.allowed(item))
          .sort((a, b) => a.text.localeCompare(b.text)),
      }))
      .filter(group => group.items.length > 0)
  }
}

export function useNavAccess() {
  // The pages that are only there for some: an older backend answers 404 and they stay hidden.
  const usage = useQuery({ queryKey: ['audit-usage-access'], queryFn: fetchUsageAccess, retry: false, staleTime: 300_000 })
  const { can } = usePermissions()
  return new NavAccess({ usage: usage.data?.available === true }, can)
}
