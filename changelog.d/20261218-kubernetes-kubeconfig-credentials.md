---
kind: added
title: Upload kubeconfigs and manage Kubernetes agents in Settings
---
Upload a kubeconfig in Settings → Credentials, then assign it to a cluster in
Kubernetes → Overview. The file is stored as a secret and cannot be revealed in
the browser. Settings → Kubernetes Agents lists the inventory agents. Each agent
authenticates with an API token credential: pick an existing one or generate a
new one, which is saved in Settings → Credentials.
