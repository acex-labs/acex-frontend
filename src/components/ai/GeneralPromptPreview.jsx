import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { fetchGeneralPrompt } from '../../api/aiSettings'

// One part of the prompt: collapsed to its title until opened.
function Part({ title, body }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-edge/50 last:border-0">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-1.5 px-3 py-1.5 text-left text-[11px] text-content hover:bg-surface-hi">
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        <span className="font-medium">{title}</span>
      </button>
      {open && <pre className="px-3 pb-2 max-h-64 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-subtle">{body}</pre>}
    </div>
  )
}

// A part as ACE-X writes it: its first line the title, then a line of '=' under it.
const split = (text) => {
  const [title, ...rest] = text.trim().split('\n')
  return { title, body: rest.join('\n').replace(/^=+\n/, '').trim() }
}

// What every AI in ACE-X is told before its own prompt, collapsed until asked for. `withOrganization` shows the
// organization context as the last part, with a link to where it is written.
export default function GeneralPromptPreview({ title, withOrganization = false }) {
  const [open, setOpen] = useState(false)
  const general = useQuery({ queryKey: ['ai-settings', 'general-prompt'], queryFn: fetchGeneralPrompt, enabled: open })
  const organization = general.data?.organization?.trim()

  return (
    <div className="bg-surface border border-edge rounded-md">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-1.5 px-3 py-2 text-left">
        {open ? <ChevronDown size={13} className="text-subtle" /> : <ChevronRight size={13} className="text-subtle" />}
        <span className="text-[11px] font-semibold text-content">{title}</span>
      </button>
      {open && (
        <div className="border-t border-edge">
          {general.isLoading && <p className="px-3 py-2 text-[11px] text-subtle animate-pulse">Loading…</p>}
          {general.isError && <p className="px-3 py-2 text-[11px] text-bad-ink">Could not load what every AI is told.</p>}
          {general.data && (
            <>
              <p className="px-3 pt-2 pb-1 text-[10px] text-subtle">From ACE-X itself, the same everywhere:</p>
              {general.data.platform.map(part => <Part key={part.slice(0, 40)} {...split(part)} />)}
              {withOrganization && (
                <div className="border-t border-edge">
                  <p className="px-3 pt-2 pb-1 text-[10px] text-subtle">
                    Then the organization context, written in <Link to="/settings/ai" className="text-brand hover:underline">Settings › AI</Link>:
                  </p>
                  {organization
                    ? <Part title="ABOUT THE ORGANIZATION" body={organization} />
                    : <p className="px-3 pb-2 text-[11px] text-subtle italic">None written.</p>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
