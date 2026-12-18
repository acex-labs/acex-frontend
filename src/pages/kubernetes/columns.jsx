import { Link } from 'react-router-dom'
import { Badge, VersionStatus } from './badges'
import { ROW_LINK, dateTime } from './kubernetesUtils'

export const NODE_COLUMNS = [
  { key: 'name', label: 'Node' },
  { key: 'ready', label: 'Status', render: ready => <Badge tone={ready ? 'good' : 'warning'}>{ready ? 'Ready' : 'Not ready'}</Badge> },
  { key: 'roles', label: 'Roles', render: roles => roles.join(', ') || '—' },
  { key: 'kubelet_version', label: 'Kubelet' },
  { key: 'os_image', label: 'OS' },
  { key: 'container_runtime', label: 'Runtime' },
  { key: 'architecture', label: 'Architecture' },
]

export const WORKLOAD_COLUMNS = [
  { key: 'name', label: 'Workload' },
  { key: 'namespace', label: 'Namespace' },
  { key: 'kind', label: 'Kind' },
  { key: 'replicas_ready', label: 'Ready / desired', render: (ready, row) =>
    ready == null && row.replicas_desired == null ? '—' : `${ready ?? '—'} / ${row.replicas_desired ?? '—'}` },
  { key: 'containers', label: 'Container images', render: containers => containers.length ? (
    <ul className="min-w-36 max-w-lg break-all font-mono text-[11px]">
      {containers.map(container => <li key={container.id} title={container.name}>{container.image}</li>)}
    </ul>
  ) : '—' },
  { key: 'helm_chart', label: 'Helm chart' },
  { key: 'component_name', label: 'Tracked component' },
]

export const VERSION_COLUMNS = [
  { key: 'component_name', label: 'Component' },
  { key: 'cluster_name', label: 'Cluster', render: (name, row) => <Link className={ROW_LINK} to={`/kubernetes/clusters/${row.cluster_id}`}>{name}</Link> },
  { key: 'running_versions', label: 'Running', render: (versions, row) => versions.length ? (
    <ul className="space-y-1">
      {versions.map(version => (
        <li key={version} className="flex items-center gap-1.5">
          <code>{version}</code>
          {row.version_statuses[version] && <VersionStatus status={row.version_statuses[version]} />}
        </li>
      ))}
    </ul>
  ) : '—' },
  { key: 'target_version', label: 'Target' },
  { key: 'golden_version', label: 'Golden' },
  { key: 'latest_version', label: 'Latest' },
  { key: 'status', label: 'Status', render: status => <VersionStatus status={status} /> },
  { key: 'eol_date', label: 'End of life' },
  { key: 'checked_at', label: 'Last checked', render: dateTime },
  { key: 'error', label: 'Check error', render: error => error ? <span className="block min-w-32 max-w-xs break-words text-red-400">{error}</span> : '—' },
]
