---
kind: fixed
title: LLDP and topology link ages read a time without a zone as UTC
---
How long ago an LLDP neighbour or a topology link was seen read a time the
backend sent without a zone as local time, so it could be an hour or two off.
It is now read as UTC, as every other time is.
