import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react'
import { updateAiAgent, verifyAiAgent } from '../../api/aiAgents'
import { fetchDestinations } from '../../api/notifications'
import { fetchAiSkills } from '../../api/aiSkills'
import { AllAiBadge } from '../aiSkills/SkillDetail'
import { apiErrorMessage } from '../../api/apiError'
import { KINDS } from '../notifications/notifications'
import { FormError } from '../ui/ApiError'
import { Age } from '../config/ConfigSync'
import { formatDateTime } from '../../time/time'
import GeneralPromptPreview from '../ai/GeneralPromptPreview'
import { ChainEditor, LimitsFields } from './ModelChainEditor'
import TaskBrowser from './TaskBrowser'
import {
  BTN_CLS, INPUT_CLS, LIMITS, PRIMARY_CLS, READ_ONLY_HINT,
  chainComplete, cleanChain, identityStatus, limitValid, limitValue, limitsForm,
} from './agent'

function Heading({ title, children }) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">{title}</span>
      <div className="flex-1 h-px bg-edge" />
      {children}
    </div>
  )
}

// Reset and Save for the changes of a tab, shown while there are some.
function SaveButtons({ dirty, valid = true, mutation, onReset }) {
  if (!dirty) return null
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-warn-ink">Not saved</span>
      <button onClick={onReset} disabled={mutation.isPending} className={BTN_CLS}>Reset</button>
      <button onClick={() => mutation.mutate()} disabled={!valid || mutation.isPending} className={PRIMARY_CLS}>
        {mutation.isPending ? 'Saving…' : 'Save'}
      </button>
    </div>
  )
}

function ReadOnly({ canWrite }) {
  return canWrite ? null : <p className="text-[11px] text-subtle">Read only. {READ_ONLY_HINT}</p>
}

// The persona: the system prompt every run of the agent starts with.
export function PersonaTab({ agent, canWrite, onSaved }) {
  const [prompt, setPrompt] = useState(agent.system_prompt ?? '')
  const save = useMutation({ mutationFn: () => updateAiAgent(agent.id, { system_prompt: prompt }), onSuccess: onSaved })
  const dirty = prompt !== (agent.system_prompt ?? '')

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 min-h-7">
        <p className="text-[11px] text-subtle">
          System prompt · revision <span className="tabular-nums text-content font-medium">{agent.revision}</span>
          <span className="ml-1">(goes up each time the prompt changes)</span>
        </p>
        <SaveButtons dirty={dirty} mutation={save} onReset={() => setPrompt(agent.system_prompt ?? '')} />
      </div>
      <GeneralPromptPreview title="What the agent is told before its persona" withOrganization />
      <textarea
        value={prompt}
        onChange={e => setPrompt(e.target.value)}
        readOnly={!canWrite}
        spellCheck={false}
        placeholder={canWrite ? 'Who the agent is, what it looks after and how it reports.' : 'No system prompt.'}
        className={`${INPUT_CLS} flex-1 min-h-0 font-mono leading-relaxed resize-none`}
      />
      <FormError error={save.error} fallback="The system prompt could not be saved." className="text-[11px] text-bad-ink" />
      <ReadOnly canWrite={canWrite} />
    </div>
  )
}

const levelsOf = agent => (agent.models ?? []).map(m => ({ ...m, reasoning_effort: m.reasoning_effort ?? null }))

// The failover chain of the agent's models and the ceilings of one run.
export function ModelsTab({ agent, canWrite, onSaved }) {
  const [levels, setLevels] = useState(() => levelsOf(agent))
  const [limits, setLimits] = useState(() => limitsForm(agent))
  const reset = (from) => { setLevels(levelsOf(from)); setLimits(limitsForm(from)) }
  const save = useMutation({
    mutationFn: () => updateAiAgent(agent.id, {
      models: cleanChain(levels),
      ...Object.fromEntries(LIMITS.map(({ key }) => [key, limitValue(limits[key])])),
    }),
    onSuccess: saved => { onSaved(saved); reset(saved) },
  })
  const dirty =
    JSON.stringify(cleanChain(levels)) !== JSON.stringify(cleanChain(levelsOf(agent))) ||
    LIMITS.some(({ key }) => limits[key] !== limitsForm(agent)[key])
  const valid = chainComplete(cleanChain(levels)) && LIMITS.every(({ key }) => limitValid(limits[key]))

  return (
    <div className="flex-1 min-h-0 overflow-auto">
      <div className="max-w-4xl space-y-5">
        <div>
          <Heading title="Failover chain">
            <SaveButtons dirty={dirty} valid={valid} mutation={save} onReset={() => reset(agent)} />
          </Heading>
          <p className="mb-2 text-[11px] text-subtle">Tried in order: when a model fails, the next level answers.</p>
          <ChainEditor levels={levels} onChange={setLevels} disabled={!canWrite} />
        </div>
        <div>
          <Heading title="Limits per run" />
          <p className="mb-2 text-[11px] text-subtle">A run stops at the first ceiling it reaches. Empty: no ceiling of the agent's own.</p>
          <LimitsFields values={limits} onChange={setLimits} disabled={!canWrite} />
        </div>
        <FormError error={save.error} fallback="The models could not be saved." className="text-[11px] text-bad-ink" />
        <ReadOnly canWrite={canWrite} />
      </div>
    </div>
  )
}

function Fact({ label, children }) {
  return (
    <div className="flex items-baseline gap-3 py-1.5 border-b border-edge last:border-0">
      <span className="w-28 shrink-0 text-[11px] text-subtle">{label}</span>
      <span className="flex-1 min-w-0 text-[11px] text-content break-all">{children ?? '—'}</span>
    </div>
  )
}

// Names in a box of fixed height that scrolls.
function Names({ title, names, empty }) {
  return (
    <div className="flex flex-col min-w-0">
      <div className="text-[11px] text-subtle mb-1">{title} <span className="tabular-nums">({names.length})</span></div>
      <div className="h-40 overflow-auto rounded border border-edge p-1.5">
        {names.length ? (
          <div className="flex flex-wrap gap-1">
            {names.map(name => (
              <span key={name} className="px-1.5 py-0.5 rounded bg-surface-hi border border-edge text-[10px] font-mono text-content">{name}</span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-subtle">{empty}</p>
        )}
      </div>
    </div>
  )
}

// What the last verify said: as stored with the agent, or as the verify just now returned it.
function Verification({ agent, result }) {
  if (result) {
    return (
      <>
        <div className={`flex items-start gap-1.5 text-xs ${result.ok ? 'text-ok-ink' : 'text-bad-ink'}`}>
          {result.ok ? <CheckCircle2 size={14} className="shrink-0 mt-px" /> : <XCircle size={14} className="shrink-0 mt-px" />}
          <span className="break-words">{result.ok ? 'The client got a token.' : result.error || 'The client got no token.'}</span>
        </div>
        <div className="mt-2 rounded border border-edge px-3">
          <Fact label="Verified">{formatDateTime(result.verified_at)}</Fact>
          <Fact label="Token for (azp)">{result.azp ? <span className="font-mono">{result.azp}</span> : null}</Fact>
          <Fact label="Expires in">{result.expires_in != null ? `${result.expires_in} s` : null}</Fact>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Names title="Roles" names={result.roles ?? []} empty="The token lists no roles." />
          <Names title="Effective permissions" names={result.permissions ?? []} empty="The roles give no permission in ACEX." />
        </div>
      </>
    )
  }
  const status = identityStatus(agent)
  return (
    <div className="space-y-1">
      <p className={`text-xs ${status.key === 'failed' ? 'text-bad-ink' : status.key === 'verified' ? 'text-ok-ink' : 'text-subtle'}`}>
        {status.key === 'failed' && <>Failed: {status.reason}</>}
        {status.key === 'verified' && 'Verified: the client got a token.'}
        {status.key === 'never' && 'Never verified.'}
        {agent.verified_at && <span className="text-subtle"> · <Age iso={agent.verified_at} /></span>}
      </p>
      <p className="text-[11px] text-subtle">Verify to see the roles the client gets and the permissions they give in ACEX.</p>
    </div>
  )
}

// Who the agent is to ACEX: its OAuth client at the identity provider, whose roles decide what it may do.
export function IdentityTab({ agent, canWrite, onSaved, onVerified }) {
  const [clientId, setClientId] = useState(agent.client_id)
  const [replacing, setReplacing] = useState(false)
  const [secret, setSecret] = useState('')
  const [result, setResult] = useState(null)

  const saveClient = useMutation({
    mutationFn: () => updateAiAgent(agent.id, { client_id: clientId.trim() }),
    onSuccess: saved => { onSaved(saved); setClientId(saved.client_id); setResult(null) },
  })
  const saveSecret = useMutation({
    mutationFn: () => updateAiAgent(agent.id, { client_secret: secret }),
    onSuccess: saved => { onSaved(saved); setSecret(''); setReplacing(false); setResult(null) },
  })
  const verify = useMutation({
    mutationFn: () => verifyAiAgent(agent.id),
    onSuccess: verification => { setResult(verification); onVerified() },
  })

  return (
    <div className="flex-1 min-h-0 overflow-auto">
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 max-w-5xl">
        <div>
          <Heading title="OAuth client" />
          <label className="block text-[11px] text-subtle mb-1">Client ID</label>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={clientId}
              onChange={e => setClientId(e.target.value)}
              readOnly={!canWrite}
              spellCheck={false}
              className={`${INPUT_CLS} font-mono`}
            />
            {canWrite && clientId.trim() !== agent.client_id && (
              <>
                <button onClick={() => setClientId(agent.client_id)} className={`${BTN_CLS} shrink-0`}>Reset</button>
                <button onClick={() => saveClient.mutate()} disabled={!clientId.trim() || saveClient.isPending} className={`${PRIMARY_CLS} shrink-0`}>
                  {saveClient.isPending ? 'Saving…' : 'Save'}
                </button>
              </>
            )}
          </div>
          <FormError error={saveClient.error} fallback="The client ID could not be saved." className="-mt-2 mb-3 text-[11px] text-bad-ink" />

          <label className="block text-[11px] text-subtle mb-1">Client secret</label>
          {replacing ? (
            <div className="flex gap-2">
              <input
                type="password"
                autoComplete="new-password"
                value={secret}
                onChange={e => setSecret(e.target.value)}
                placeholder="New secret"
                autoFocus
                className={INPUT_CLS}
              />
              <button onClick={() => { setReplacing(false); setSecret('') }} className={`${BTN_CLS} shrink-0`}>Cancel</button>
              <button onClick={() => saveSecret.mutate()} disabled={!secret || saveSecret.isPending} className={`${PRIMARY_CLS} shrink-0`}>
                {saveSecret.isPending ? 'Saving…' : 'Replace'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-subtle">Stored encrypted; never shown.</span>
              {canWrite && <button onClick={() => setReplacing(true)} className="text-[11px] text-brand hover:underline">Replace secret</button>}
            </div>
          )}
          <FormError error={saveSecret.error} fallback="The secret could not be replaced." className="mt-2 text-[11px] text-bad-ink" />
          <p className="mt-3 text-[11px] text-subtle">
            The roles the identity provider gives the client decide what the agent may do in ACEX. Verify again after a change to the client or its roles.
          </p>
          <div className="mt-3"><ReadOnly canWrite={canWrite} /></div>
        </div>

        <div>
          <Heading title="Verification">
            <button
              onClick={() => verify.mutate()}
              disabled={!canWrite || verify.isPending}
              title={canWrite ? 'Get a token as the client and read what it holds' : READ_ONLY_HINT}
              className={BTN_CLS}
            >
              <ShieldCheck size={11} />
              {verify.isPending ? 'Verifying…' : 'Verify'}
            </button>
          </Heading>
          <FormError error={verify.error} fallback="The verification could not be run." className="mb-2 text-[11px] text-bad-ink" />
          <Verification agent={agent} result={result} />
        </div>
      </div>
    </div>
  )
}

// The tasks the agent has been given, and the open one with its report and transcript.
export function TasksTab({ agent, canRun, selectedTask, onSelectTask }) {
  return (
    <TaskBrowser
      agentId={agent.id}
      selectedId={selectedTask}
      onSelect={onSelectTask}
      canRun={canRun}
      empty={canRun ? 'No tasks yet. Assign one to see how the agent works on it.' : 'No tasks yet.'}
    />
  )
}

// The least severity a report needs to go to a destination, as people read it.
const LEAST_SEVERITY = [
  { value: 'ok', label: 'Every report' },
  { value: 'info', label: 'Info and worse' },
  { value: 'warning', label: 'Warnings and worse' },
  { value: 'critical', label: 'Only critical' },
]

const destinationsOf = agent => Object.fromEntries((agent.destinations ?? []).map(d => [d.destination_id, d.min_severity]))

// Where the agent's reports go: each notification destination it sends to, from the least severity a report needs.
// A person who assigns a task can choose other destinations for it.
export function DestinationsTab({ agent, canWrite, onSaved }) {
  const destinations = useQuery({ queryKey: ['notification-destinations'], queryFn: fetchDestinations, retry: false })
  const [chosen, setChosen] = useState(() => destinationsOf(agent))
  const save = useMutation({
    mutationFn: () => updateAiAgent(agent.id, {
      destinations: Object.entries(chosen).map(([id, min_severity]) => ({ destination_id: Number(id), min_severity })),
    }),
    onSuccess: saved => { onSaved(saved); setChosen(destinationsOf(saved)) },
  })
  const dirty = JSON.stringify(chosen) !== JSON.stringify(destinationsOf(agent))
  const toggle = (id) => setChosen(({ [id]: present, ...rest }) => (present ? rest : { ...rest, [id]: 'warning' }))

  return (
    <div className="flex-1 min-h-0 overflow-auto">
      <div className="max-w-3xl">
        <Heading title="Report destinations">
          <SaveButtons dirty={dirty} mutation={save} onReset={() => setChosen(destinationsOf(agent))} />
        </Heading>
        <p className="mb-3 text-[11px] text-subtle">
          When a task ends with a report, it is posted to each destination whose least severity the report reaches.
          A task can be given other destinations when it is assigned. Destinations are kept under Settings › Notifications.
        </p>
        {destinations.error && (
          <p className="text-[11px] text-bad-ink">
            {apiErrorMessage(destinations.error, 'The destinations could not be loaded.')}
            {destinations.error.status === 403 && ' Seeing them needs the permission notifications.read.'}
          </p>
        )}
        {destinations.data?.length === 0 && <p className="text-[11px] text-subtle">No notification destinations yet.</p>}
        <ul className="divide-y divide-edge/60 rounded border border-edge empty:hidden">
          {(destinations.data ?? []).map(d => {
            const kind = KINDS[d.kind]
            const on = chosen[d.id] != null
            return (
              <li key={d.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                  <input type="checkbox" checked={on} disabled={!canWrite} onChange={() => toggle(d.id)} />
                  {kind && <kind.icon size={12} className="text-subtle shrink-0" />}
                  <span className={`truncate ${on ? 'text-content' : 'text-subtle'}`}>{d.name}</span>
                  {!d.enabled && <span className="text-[10px] text-subtle">(disabled)</span>}
                </label>
                <select
                  value={chosen[d.id] ?? 'warning'}
                  disabled={!canWrite || !on}
                  onChange={e => setChosen(c => ({ ...c, [d.id]: e.target.value }))}
                  className={`${INPUT_CLS} w-44`}
                >
                  {LEAST_SEVERITY.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </li>
            )
          })}
        </ul>
        <FormError error={save.error} fallback="The destinations could not be saved." className="mt-2 text-[11px] text-bad-ink" />
        <div className="mt-2"><ReadOnly canWrite={canWrite} /></div>
      </div>
    </div>
  )
}


// The skills the agent has: those assigned to it and those of every AI. They are assigned in the skill library.
export function SkillsTab({ agent }) {
  const skills = useQuery({ queryKey: ['ai-skills', { agentId: agent.id }], queryFn: () => fetchAiSkills({ agentId: agent.id }) })
  const list = skills.data ?? []

  return (
    <div className="flex-1 min-h-0 flex flex-col max-w-3xl">
      <Heading title="Skills">
        <Link to="/autopilot/skills" className="text-[11px] text-brand hover:underline">Skill library</Link>
      </Heading>
      <p className="mb-3 text-[11px] text-subtle">
        The agent is told each skill's name and description, and loads its instructions when a task matches. Skills are
        written and assigned in the skill library.
      </p>
      {skills.error && <p className="text-[11px] text-bad-ink">{apiErrorMessage(skills.error, 'The skills could not be loaded.')}</p>}
      {skills.isLoading && <p className="text-[11px] text-subtle">Loading…</p>}
      {skills.data && list.length === 0 && <p className="text-[11px] text-subtle">The agent has no skills.</p>}
      <ul className="flex-1 min-h-0 overflow-auto rounded border border-edge divide-y divide-edge/60 empty:hidden">
        {list.map(skill => (
          <li key={skill.id}>
            <Link to={`/autopilot/skills/${skill.id}`} className="block px-3 py-2 hover:bg-surface-hi transition-colors">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-content">{skill.name}</span>
                {skill.all_ai ? <AllAiBadge /> : <span className="text-[10px] text-subtle">assigned</span>}
              </div>
              <p className="text-[11px] text-subtle mt-0.5 line-clamp-2">{skill.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
