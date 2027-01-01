import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchOrganizationContext, saveOrganizationContext } from '../../api/aiSettings'
import { usePermissions } from '../../auth/usePermissions'
import GeneralPromptPreview from '../../components/ai/GeneralPromptPreview'
import TaskChains from '../../components/ai/TaskChains'
import PageHeader from '../../components/ui/PageHeader'
import { AuditSummary } from '../../components/ui/AuditFields'
import { FormError } from '../../components/ui/ApiError'

const BTN_CLS = 'flex items-center gap-1 px-2 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content disabled:opacity-40 transition-colors'
const PRIMARY_CLS = 'flex items-center gap-1 px-3 py-1 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40 transition-opacity'
const WRITE_PERMISSION = 'ai.settings.write'

const PLACEHOLDER = `What every AI here should know about the company and its network, for example:

- Who we are and what the network serves
- How sites, nodes and VLANs are named
- How the network is built: core, distribution, access, WAN
- How changes are made and approved`

// What the administrators tell every AI in ACE-X — the assistant, the analysis and the AI agents — about the
// organization that runs it: written once, after ACE-X's own description of itself and before each AI's own prompt.
export default function AiSettingsPage() {
  const queryClient = useQueryClient()
  const { can } = usePermissions()
  const canWrite = can(WRITE_PERMISSION)
  const stored = useQuery({ queryKey: ['ai-settings', 'organization-context'], queryFn: fetchOrganizationContext })
  const [text, setText] = useState('')
  useEffect(() => { if (stored.data) setText(stored.data.text) }, [stored.data])

  const save = useMutation({
    mutationFn: () => saveOrganizationContext(text),
    onSuccess: saved => {
      queryClient.setQueryData(['ai-settings', 'organization-context'], saved)
      queryClient.invalidateQueries({ queryKey: ['ai-settings', 'general-prompt'] })
    },
  })
  const dirty = stored.data !== undefined && text !== stored.data.text

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="AI"
        description="The models of the assistant and the configuration analysis, and what every AI in ACE-X is told about the organization that runs it."
      />
      <div className="flex-1 min-h-0 overflow-auto p-6">
        <div className="max-w-4xl flex flex-col gap-4 h-full">
          <TaskChains canWrite={canWrite} />
          <div className="flex flex-col gap-2 flex-1 min-h-[16rem]">
            <div className="flex items-center justify-between gap-3 min-h-7">
              <div>
                <h2 className="text-xs font-semibold text-content">Organization context</h2>
                <p className="text-[11px] text-subtle">
                  Comes after ACE-X's own description of itself and before each AI's own prompt. Markdown. Empty for none.
                </p>
              </div>
              {dirty && canWrite && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-warn-ink">Not saved</span>
                  <button onClick={() => setText(stored.data.text)} disabled={save.isPending} className={BTN_CLS}>Reset</button>
                  <button onClick={() => save.mutate()} disabled={save.isPending} className={PRIMARY_CLS}>
                    {save.isPending ? 'Saving…' : 'Save'}
                  </button>
                </div>
              )}
            </div>
            {stored.isLoading && <p className="text-xs text-subtle animate-pulse">Loading…</p>}
            <FormError error={stored.error} fallback="Could not load the organization context." className="text-[11px] text-bad-ink" />
            {stored.data && (
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                readOnly={!canWrite}
                spellCheck={false}
                placeholder={canWrite ? PLACEHOLDER : 'No organization context.'}
                className="flex-1 min-h-0 w-full bg-surface-hi border border-edge rounded px-3 py-2 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 font-mono leading-relaxed resize-none"
              />
            )}
            <FormError error={save.error} fallback="The organization context could not be saved." className="text-[11px] text-bad-ink" />
            <div className="flex items-center justify-between gap-3">
              {stored.data && <AuditSummary item={stored.data} />}
              {!canWrite && <p className="text-[11px] text-subtle">Read only. Changing it needs the permission {WRITE_PERMISSION}.</p>}
            </div>
          </div>
          <GeneralPromptPreview title="What ACE-X tells every AI before this" />
        </div>
      </div>
    </div>
  )
}
