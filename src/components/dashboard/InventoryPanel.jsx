import { useNavigate } from 'react-router-dom'
import { Section, PanelHead, OpenButton } from './cardParts'

// The ways the nodes divide, each value a way to the node list filtered on it.
const SHARES = [
  { key: 'nodes_by_role', title: 'Roles', filter: 'role' },
  { key: 'nodes_by_os', title: 'Operating systems', filter: 'os' },
  { key: 'nodes_by_vendor', title: 'Vendors', filter: 'vendor' },
  { key: 'nodes_by_admin_status', title: 'Admin status', filter: 'admin_status' },
  { key: 'nodes_by_provision_status', title: 'Provisioning', filter: 'provision_status' },
]

// One value's share: its name and count, and a bar of its part of the whole, in one hue.
function ShareRow({ label, count, total, onClick }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className="w-full px-1.5 py-1 rounded text-left enabled:hover:bg-surface-hi transition-colors"
    >
      <span className="flex items-baseline justify-between gap-2 text-xs">
        <span className={`truncate ${label == null ? 'text-subtle' : 'text-content'}`}>{label ?? 'none'}</span>
        <span className="tabular-nums text-subtle">{count}</span>
      </span>
      <span className="block mt-1 h-[3px] rounded-full bg-surface-hi overflow-hidden">
        <span className="block h-full rounded-full bg-brand/60" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
      </span>
    </button>
  )
}

// The inventory: how much of each there is, how the nodes divide, and the sites and nodes of each region. `regions`
// are the overview's, to open one; `regionInfo` names them.
export default function InventoryPanel({ summary, regions, regionInfo, onSelectRegion, onClose }) {
  const navigate = useNavigate()
  if (!summary) return <PanelHead title="Inventory" subtitle="Loading…" onClose={onClose} />
  const counts = [
    [summary.nodes, 'nodes'], [summary.assets, 'assets'], [summary.sites, 'sites'], [summary.regions, 'regions'],
    [summary.availability_zones, 'zones'],
  ].filter(([n, noun]) => n || noun !== 'zones')
  const list = (filter, value) => navigate(`/network/nodes?${new URLSearchParams({ [filter]: value })}`)

  return (
    <>
      <PanelHead title="Inventory" subtitle={counts.map(([n, noun]) => `${n} ${noun}`).join(' · ')} onClose={onClose} />
      <div className="overflow-auto min-h-0 flex-1">
        {SHARES.filter(s => summary[s.key].length).map(({ key, title, filter }) => (
          <Section key={key} title={title} aside={summary[key].length}>
            <div className="-mx-1.5">
              {summary[key].map(share => (
                <ShareRow
                  key={share.value ?? '-'}
                  label={share.value}
                  count={share.count}
                  total={summary.nodes}
                  onClick={share.value == null ? null : () => list(filter, share.value)}
                />
              ))}
            </div>
          </Section>
        ))}
        {summary.per_region.length > 0 && (
          <Section title="Regions" aside={summary.per_region.length}>
            <div className="-mx-1.5">
              {summary.per_region.map(r => {
                const region = regions?.find(each => each.key === r.name)
                return (
                  <ShareRow
                    key={r.name}
                    label={`${regionInfo.get(r.name)?.display_name || r.name} · ${r.sites} ${r.sites === 1 ? 'site' : 'sites'}`}
                    count={r.nodes}
                    total={summary.nodes}
                    onClick={region ? () => onSelectRegion(region) : null}
                  />
                )
              })}
            </div>
          </Section>
        )}
      </div>
      <OpenButton onClick={() => navigate('/network/nodes')}>Open node list</OpenButton>
    </>
  )
}
