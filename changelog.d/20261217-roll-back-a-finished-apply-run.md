---
kind: added
title: Roll back a finished apply run
---
An apply run's drawer has "Roll back this run". It makes a plan that puts each node back as it was before the run, within what the run touched, and opens it where you review and apply plans: what the run added is removed, what it changed is set back. It works for a run that succeeded and for one that failed partway. A secret the run changed cannot be put back, so the plan lists it as one it can't put back. When the rollback has been applied, the node's row says `rolled back` when it reads as it did before the run, and `rollback incomplete` with the lines that differ when it does not. A push that failed partway without a rollback now says so in its row: `not rolled back`, and that the node may be partly configured.
