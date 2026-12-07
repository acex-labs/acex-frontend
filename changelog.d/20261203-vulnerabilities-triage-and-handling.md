---
kind: changed
title: Triage vulnerabilities and keep a backlog of what to fix
---
CVEs are now under **Vulnerabilities**, which lists every vulnerability of
the operating systems your nodes run, the ones that affect you and the most
severe first. Filter by whether it affects you, how it is handled, the
assessment, CISA's list of exploited vulnerabilities and whether it is
resolved. **Load CVEs** fetches them from NVD and says when they were last
brought up to date and for which platforms.

Open a vulnerability to see the affected assets, its details and its history,
and to mark it seen or acknowledged with an assessment: remediate, not
applicable, risk accepted or an exception with a review date. Accepting a risk
or granting an exception needs the permission `vulnerabilities.accept_risk`.

**Backlog** lists what is to be fixed: vulnerabilities acknowledged for
remediation, and risks accepted or exceptions whose review date has passed,
marked overdue. The overdue and those CISA wants fixed soonest come first, and
a vulnerability leaves the backlog by itself once no asset runs what it
describes; **Show resolved** brings those back. The Discover CVEs page is gone,
and old `/cves` links lead to the new pages.
