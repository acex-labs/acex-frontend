import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Upload } from 'lucide-react'
import { fetchAiAgents } from '../../api/aiAgents'
import { fetchAiSkills } from '../../api/aiSkills'
import { apiErrorMessage } from '../../api/apiError'
import { usePermissions } from '../../auth/usePermissions'
import PageHeader from '../../components/ui/PageHeader'
import AgentAvatar from '../../components/aiAgents/AgentAvatar'
import { BTN_CLS, PRIMARY_CLS, WRITE_PERMISSION } from '../../components/aiAgents/agent'
import ImportSkillModal from '../../components/aiSkills/ImportSkillModal'
import SkillDetail, { AllAiBadge } from '../../components/aiSkills/SkillDetail'
import SkillFormModal from '../../components/aiSkills/SkillFormModal'

const BASE = '/autopilot/skills'
// How many agents a card shows by face before it counts the rest.
const FACES = 4

// One skill in the library: its name and description, and who has it.
function SkillCard({ skill, agentsById, selected, onClick }) {
  const assigned = skill.agent_ids.map(id => agentsById.get(id)).filter(Boolean)
  return (
    <button
      onClick={onClick}
      className={[
        'text-left rounded-lg border p-3 flex flex-col gap-2 min-h-32 transition-colors',
        selected ? 'border-brand bg-brand/5' : 'border-edge bg-surface hover:border-brand/40',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-xs font-semibold text-content break-all">{skill.name}</span>
        {skill.all_ai && <AllAiBadge />}
      </div>
      <p className="text-[11px] text-subtle leading-snug line-clamp-3 flex-1">{skill.description}</p>
      <div className="flex items-center justify-between gap-2 text-[10px] text-subtle">
        {skill.all_ai ? (
          <span>Every AI</span>
        ) : assigned.length ? (
          <span className="flex items-center gap-1 min-w-0" title={assigned.map(a => a.name).join(', ')}>
            {assigned.slice(0, FACES).map(a => <AgentAvatar key={a.id} seed={a.id} name={a.name} size="sm" />)}
            {assigned.length > FACES && <span className="tabular-nums">+{assigned.length - FACES}</span>}
            {assigned.length === 1 && <span className="truncate">{assigned[0].name}</span>}
          </span>
        ) : (
          <span className="text-warn-ink">Not assigned</span>
        )}
        <span className="tabular-nums shrink-0">rev {skill.revision}</span>
      </div>
    </button>
  )
}

// The skills of the AI as a card index: every skill on a card, found by its name or description, and the open one
// below with its instructions and who has it. The open skill is in the address: /autopilot/skills/<id>
export default function SkillsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { id } = useParams()
  const selectedId = id ? Number(id) : null
  const [modal, setModal] = useState(null) // 'create' | 'edit' | 'import' | null
  const [filter, setFilter] = useState('')
  const { can } = usePermissions()
  const canWrite = can(WRITE_PERMISSION)

  const { data: skills = [], isLoading, error } = useQuery({ queryKey: ['ai-skills'], queryFn: () => fetchAiSkills() })
  const { data: agents = [] } = useQuery({ queryKey: ['ai-agents'], queryFn: fetchAiAgents })
  const agentsById = new Map(agents.map(a => [a.id, a]))
  const selected = skills.find(s => s.id === selectedId) ?? null
  const needle = filter.trim().toLowerCase()
  const shown = needle ? skills.filter(s => `${s.name} ${s.description}`.toLowerCase().includes(needle)) : skills
  const forAll = skills.filter(s => s.all_ai).length
  const unassigned = skills.filter(s => !s.all_ai && !s.agent_ids.length).length

  const open = (skillId) => navigate(skillId == null ? BASE : `${BASE}/${skillId}`)
  const saved = (skill) => {
    queryClient.setQueryData(['ai-skills'], (old = []) =>
      old.some(s => s.id === skill.id) ? old.map(s => (s.id === skill.id ? skill : s)) : [...old, skill])
    queryClient.invalidateQueries({ queryKey: ['ai-skills'] })
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Skills"
        description={
          skills.length
            ? `${skills.length} skill${skills.length !== 1 ? 's' : ''} · ${forAll} for all AI${unassigned ? ` · ${unassigned} not assigned` : ''}`
            : 'Knowledge and instructions the AI loads when a task needs them'
        }
        actions={canWrite && (
          <div className="flex items-center gap-1.5">
            <button onClick={() => setModal('import')} className={BTN_CLS}><Upload size={11} /> Import SKILL.md</button>
            <button onClick={() => setModal('create')} className={PRIMARY_CLS}><Plus size={12} /> Write skill</button>
          </div>
        )}
      />

      <div className={`${selected ? 'h-64 shrink-0 border-b border-edge' : 'flex-1 min-h-0'} flex flex-col`}>
        <div className="px-6 pt-3 pb-2 shrink-0">
          <label className="relative block max-w-sm">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder="Find a skill by name or description"
              className="w-full bg-surface-hi border border-edge rounded pl-7 pr-2 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50"
            />
          </label>
        </div>
        <div className="flex-1 min-h-0 overflow-auto px-6 pb-4">
          {isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-32 rounded-lg border border-edge bg-surface animate-pulse" />)}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
              {shown.map(skill => (
                <SkillCard
                  key={skill.id}
                  skill={skill}
                  agentsById={agentsById}
                  selected={skill.id === selectedId}
                  onClick={() => open(skill.id === selectedId ? null : skill.id)}
                />
              ))}
            </div>
          )}
          {error && <p className="py-4 text-xs text-bad-ink">{apiErrorMessage(error, 'The skills could not be loaded.')}</p>}
          {!isLoading && !error && skills.length === 0 && (
            <p className="py-4 text-xs text-subtle">
              No skills yet.{canWrite && ' Write one, or import a SKILL.md: how to run a check, how nodes are named, what a report should look like.'}
            </p>
          )}
          {!isLoading && skills.length > 0 && shown.length === 0 && <p className="py-4 text-xs text-subtle">No skill matches “{filter}”.</p>}
        </div>
      </div>

      {selected && (
        <SkillDetail
          key={selected.id}
          skill={selected}
          agents={agents}
          canWrite={canWrite}
          onEdit={() => setModal('edit')}
          onSaved={saved}
          onDeleted={() => { open(null); queryClient.invalidateQueries({ queryKey: ['ai-skills'] }) }}
          onClose={() => open(null)}
        />
      )}
      {(modal === 'create' || modal === 'edit') && (
        <SkillFormModal
          skill={modal === 'edit' ? selected : null}
          onClose={() => setModal(null)}
          onSaved={skill => { setModal(null); saved(skill); open(skill.id) }}
        />
      )}
      {modal === 'import' && (
        <ImportSkillModal onClose={() => setModal(null)} onImported={skill => { setModal(null); saved(skill); open(skill.id) }} />
      )}
    </div>
  )
}
