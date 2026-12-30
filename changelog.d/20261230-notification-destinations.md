---
kind: added
title: Reports of AI agents go to Teams, Slack and webhooks
---
**Settings › Notifications** keeps the places ACE-X posts messages to: a Teams
channel through a Workflows webhook, a Slack channel through an incoming
webhook, or any webhook, which can sign its messages. A destination's URL is
stored encrypted and never shown again. **Send test** posts a test message,
and each destination lists what was sent to it and how it went.

An AI agent's new **Destinations** tab chooses where its reports go, each from
the least severity a report needs: every report, info and worse, warnings and
worse, or only critical. **Assign task** can send one task's report somewhere
else instead. A task's **Result** shows where its report was sent, and why a
message failed.

Seeing destinations needs `notifications.read`; adding, changing, testing and
deleting them needs `notifications.write`.
