---
kind: fixed
title: Agent status also reads times that are sent with a time zone
refs: ADO-378545
---
The Collection Agents, Telemetry Agents and About pages read the time of an agent's last acknowledgement whether the API sends it with a time zone or without one. Update the web interface before or together with the API that sends the zone: an older web interface shows every agent as Offline.
