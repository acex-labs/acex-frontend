---
kind: added
title: A notice and a count for the merge requests that wait to be merged
---
While a merge request waits in a git repository that ACEX reads, the sidebar has Merge requests at the bottom, with the number that wait. Open it to see them under the site of their repository, with who sent or opened each and when; each row opens the merge request on GitLab, where it is reviewed and merged. One that GitLab says cannot be merged as it is, is marked Conflicts. When a new one appears, a small notice in the top right corner says which site it is for and links to it. The notice comes once in each browser, and not for a merge request you sent yourself from that browser. Merge requests opened on GitLab by hand are shown too. If a repository's GitLab cannot be asked, for example because its merge request token has expired, the menu says which repository and why. Nothing is shown while no merge request waits. Needs a backend that has the list of waiting merge requests.
