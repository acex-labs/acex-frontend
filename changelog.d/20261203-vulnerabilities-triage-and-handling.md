---
kind: changed
title: Triage and handle vulnerabilities under Vulnerabilities
---
CVEs are now under **Vulnerabilities**. **Triage** lists what affects your
nodes, or may, and nobody has decided on yet; **All vulnerabilities** lists
everything, filtered by whether it affects you, how it is handled, the
assessment, CISA's list of exploited vulnerabilities and whether it is
resolved. **Load CVEs** fetches the CVEs of the operating systems your nodes
run, and says when they were last brought up to date and for which platforms.

Open a vulnerability to see the affected assets, its details and its history,
and to mark it seen or acknowledged with an assessment: remediate, not
applicable, risk accepted or an exception with a review date. Accepting a risk
or granting an exception needs the permission `vulnerabilities.accept_risk`.
The Discover CVEs page is gone, and old `/cves` links lead to the new pages.
