import { useQuery } from '@tanstack/react-query'
import { fetchAssignees } from '../../api/tickets'
import { INPUT_CLS } from '../aiAgents/agent'
import SuggestInput from '../ui/SuggestInput'

const KINDS = [
  { value: '', label: 'No one' },
  { value: 'person', label: 'Person' },
  { value: 'group', label: 'Group' },
  { value: 'agent', label: 'AI agent' },
]

const PLACEHOLDERS = { person: 'name@example.com', group: 'Group name', agent: 'Agent name' }

// Whom a ticket is assigned to: a person by e-mail, a group by name or an AI agent, with what the provider suggests.
// `value` is an assignee ({kind, ref}) or null.
export default function AssigneePicker({ value, onChange, disabled }) {
  const kind = value?.kind ?? ''
  const suggested = useQuery({
    queryKey: ['tickets', 'assignees'],
    queryFn: () => fetchAssignees(''),
    enabled: !disabled,
    staleTime: 60_000,
  })
  const options = (suggested.data ?? []).filter(a => a.kind === kind).map(a => a.ref)

  return (
    <div className="flex items-center gap-2">
      <select
        value={kind}
        disabled={disabled}
        onChange={e => onChange(e.target.value ? { kind: e.target.value, ref: '' } : null)}
        className={`${INPUT_CLS} !w-32 shrink-0`}
      >
        {KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
      </select>
      {kind && (
        <div className="flex-1 min-w-0">
          <SuggestInput
            value={value.ref}
            onChange={ref => onChange({ kind, ref })}
            options={options}
            disabled={disabled}
            placeholder={PLACEHOLDERS[kind]}
            className={INPUT_CLS}
          />
        </div>
      )}
    </div>
  )
}
