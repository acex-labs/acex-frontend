---
kind: added
title: AI agents can be given tasks and followed live as they work
---
**Assign task** on an AI agent gives it a task in words. The agent works on it
by itself with the tools its identity allows and ends it with a report. The
report is shown in ACEX and sent nowhere. The agent's **Tasks** tab, and
**Autopilot › Tasks** for every agent, list the tasks with their state, the
severity of their report, and how long they took.

Open a task to see its report, with findings that link to their nodes. Below
it are the rounds, tokens and cost it used against its limits, the nodes it
looked at, and its transcript: what the agent was told, its plan and each tool
call with what the call returned. The transcript updates live while the agent
works. A task still going can be cancelled.

Seeing tasks needs `ai.agents.runs.read`, and everyone with it sees every
agent's tasks. Assigning and cancelling them needs `ai.agents.run`.
