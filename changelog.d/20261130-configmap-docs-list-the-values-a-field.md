---
kind: changed
title: ConfigMap docs list the values a field takes, such as the STP mode
---
On Configs > Docs the Values column used to be empty for many fields, so you could not tell what to set. It now shows the choices a field is documented to take, for example `rapid-pvst`, `pvst` and `mst` for the spanning tree mode, or a range such as 1–20 for the hold count. The example next to it uses the first choice, or the lowest number in the range, instead of `"..."` or `0`. The values are guidance: you can still type another one in the Builder, and the device driver decides what it accepts. Needs the matching backend version to show the new values; with an older one the column looks as before.
