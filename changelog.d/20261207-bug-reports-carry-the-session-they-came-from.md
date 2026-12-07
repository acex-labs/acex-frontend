---
kind: added
title: A bug report carries the session it was sent from
audience: admin
---
The web interface sends a random session id with every call to ACEX, one for each browser tab: a reload keeps it, a new
tab has another. A bug report sent from the tab shows it, so that an administrator can look up in the audit log what
was done in that session before the problem. The id goes only to ACEX, not to the other services the interface talks
to. A backend that does not record sessions ignores it.
