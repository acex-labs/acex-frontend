import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as Toast from '@radix-ui/react-toast'
import { ExternalLink, GitPullRequest, X } from 'lucide-react'
import { takeUnseen } from './seen'
import { placeOf, useOpenMergeRequests } from './useOpenMergeRequests'

// Long enough to read, and the notice waits while the pointer is on it.
const SHOWN_MS = 10_000

/** "site fal", "site fal and site got", "site fal, site got and repository maps". */
function listed(places) {
  if (places.length <= 1) return places.join('')
  return `${places.slice(0, -1).join(', ')} and ${places.at(-1)}`
}

function One({ item }) {
  const from = item.sent_by ? `Sent from ACEX by ${item.sent_by}` : item.author ? `Opened by ${item.author}` : null
  return (
    <>
      <Toast.Title className="text-[12px] font-medium text-content">
        A merge request is waiting for {placeOf(item)}
      </Toast.Title>
      <Toast.Description className="mt-0.5 text-[11px] text-subtle">
        <span className="block truncate text-content">{item.title}</span>
        {from && <span className="block truncate">{from}</span>}
      </Toast.Description>
      <Toast.Action altText="Open the merge request on the git host" asChild>
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-brand hover:underline"
        >
          Open it on the git host <ExternalLink size={11} />
        </a>
      </Toast.Action>
    </>
  )
}

function Several({ items }) {
  const places = [...new Set(items.map(placeOf))].sort()
  return (
    <>
      <Toast.Title className="text-[12px] font-medium text-content">
        {items.length} merge requests are waiting
      </Toast.Title>
      <Toast.Description className="mt-0.5 text-[11px] text-subtle">
        For {listed(places)}.
      </Toast.Description>
      <Toast.Action altText="Show the merge requests that wait" asChild>
        <Link to="/configs/merge-requests" className="mt-1.5 inline-flex text-[11px] text-brand hover:underline">
          Show them under Authoring › Merge Requests
        </Link>
      </Toast.Action>
    </>
  )
}

/**
 * A notice in the top right corner when a merge request waits that this browser has not told its user
 * about: which site it is for, and the way to it on the git host. Several at once come as one notice.
 */
export default function MergeRequestToasts() {
  const { data } = useOpenMergeRequests()
  // Each notice: { id, items }, the merge requests that were new together.
  const [notices, setNotices] = useState([])

  useEffect(() => {
    if (!data) return
    const unseen = takeUnseen(data)
    if (unseen.length > 0) setNotices(shown => [...shown, { id: unseen[0].url, items: unseen }])
  }, [data])

  const dismiss = id => setNotices(shown => shown.filter(notice => notice.id !== id))

  return (
    <Toast.Provider duration={SHOWN_MS} swipeDirection="right" label="Notice">
      {notices.map(notice => (
        <Toast.Root
          key={notice.id}
          onOpenChange={open => { if (!open) dismiss(notice.id) }}
          className="toast flex items-start gap-2.5 rounded-lg border border-edge bg-surface p-3 shadow-xl"
        >
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">
            <GitPullRequest size={13} />
          </span>
          <div className="min-w-0 flex-1">
            {notice.items.length === 1 ? <One item={notice.items[0]} /> : <Several items={notice.items} />}
          </div>
          <Toast.Close aria-label="Dismiss" className="shrink-0 rounded text-subtle transition-colors hover:text-content">
            <X size={13} />
          </Toast.Close>
        </Toast.Root>
      ))}
      <Toast.Viewport className="fixed top-4 right-4 z-[60] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none" />
    </Toast.Provider>
  )
}
