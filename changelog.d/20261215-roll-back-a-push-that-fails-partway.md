---
kind: added
title: Roll back a push that fails partway
---
Apply has an option, "Roll back if the push fails", off by default. A node whose push fails partway is put back as it was before it, and its row in the run says whether it reads as before again (`rolled back`) or may not (`rollback incomplete`), with what still differs and, where the node reads differently from before, the lines that differ. A push that removes or changes a secret cannot be put back, so with the option on it is not sent: the plan marks those nodes and says so before you apply, and the run says `not sent` with what a rollback could not undo.
