import { apiFetch } from './client.js'

// Who the caller is: the roles of their token, also those that give nothing, and each permission they hold with the
// roles that give it. An older backend answers 404.
export const fetchMe = () => apiFetch('/api/v1/auth/me')

// How this installation checks permissions: every permission, the roles of the settings with what they hold, and the
// mode of the checks of each group.
export const fetchAuthorization = () => apiFetch('/api/v1/auth/permissions')
