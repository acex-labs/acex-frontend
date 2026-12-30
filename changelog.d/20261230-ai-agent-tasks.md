---
kind: added
title: AI agents can be given tasks and followed live as they work
---
**Assign task** on an AI agent gives it a task in words. The agent works on it
by itself with the tools its identity allows and ends it with a report. The
report is shown in ACEX and sent nowhere. The agent's **Tasks** tab, and
**Autopilot › Tasks** for every agent, list the tasks with their state, the
summary and severity of their report, and how long they took.

An open task shows the rounds, tokens and cost it used against its limits, and
two tabs. **Result** has the report: its severity and summary on top, then the
findings worst first, each with the nodes it concerns and a suggested action,
and the nodes the agent looked at. For a task that failed or stopped, Result
says why. **Transcript** shows what the agent was told, its plan and each tool
call with what the call returned, live while the agent works. The task opens on
Transcript while it runs and on Result once it is done. Nodes show by their
hostnames. **Download PDF** on Result prints the report, or saves it as PDF,
with what the agent did: its plan, each tool call in order with the nodes it
named and how it went, and the agent's notes between them. An appendix shows
what each tool returned, cut to 40 lines. A task still going can be cancelled.

Seeing tasks needs `ai.agents.runs.read`, and everyone with it sees every
agent's tasks. Assigning and cancelling them needs `ai.agents.run`.
