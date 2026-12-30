import { Hash, MessageSquare, Webhook } from 'lucide-react'

// What the notification pages share: the kinds of destination, the states of a delivery, the permissions.

export const READ_PERMISSION = 'notifications.read'
export const WRITE_PERMISSION = 'notifications.write'
export const READ_ONLY_HINT = `Changing destinations needs the permission ${WRITE_PERMISSION}.`

export const KINDS = {
  teams: {
    label: 'Teams',
    icon: MessageSquare,
    hint: 'In the channel: Workflows › "Post to a channel when a webhook request is received", then copy its URL.',
    placeholder: 'https://….logic.azure.com/workflows/…',
  },
  slack: {
    label: 'Slack',
    icon: Hash,
    hint: 'A Slack app with Incoming Webhooks: add a webhook for the channel and copy its URL.',
    placeholder: 'https://hooks.slack.com/services/…',
  },
  webhook: {
    label: 'Webhook',
    icon: Webhook,
    hint: 'Any HTTP(S) endpoint. It is posted the message as JSON; with a secret, signed in X-ACEX-Signature.',
    placeholder: 'https://…',
  },
}

export const DELIVERY_STATES = {
  queued: { label: 'Queued', cls: 'bg-surface-hi text-subtle border border-edge' },
  sent: { label: 'Sent', cls: 'bg-ok/10 text-ok-ink' },
  failed: { label: 'Failed', cls: 'bg-bad/10 text-bad-ink' },
}

export const isPending = (delivery) => delivery.state === 'queued'
