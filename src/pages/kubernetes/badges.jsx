import { TONES, VERSION_STATUS } from './kubernetesUtils'

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${TONES[tone]}`}>{children}</span>
}

export function VersionStatus({ status }) {
  const [label, tone] = VERSION_STATUS[status] ?? VERSION_STATUS.unknown
  return <Badge tone={tone}>{label}</Badge>
}
