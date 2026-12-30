---
kind: fixed
title: A credential with the source HashiCorp Vault can be created
---
Creating a credential with the source **HashiCorp Vault** under **Settings ›
Credentials** failed with "Failed to create credential." Now it is created from
the Vault path alone, and **Create** waits until the path is filled in. When
creating a credential fails, the message of the API is shown instead of a
general one.
