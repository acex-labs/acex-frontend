import { apiFetch } from './client'

// Git repositories the backend reads ConfigMaps from.

const BASE = '/api/v1/git_repositories'

export const fetchGitRepositories = () => apiFetch(BASE)

export const createGitRepository = (data) =>
  apiFetch(BASE, { method: 'POST', body: JSON.stringify(data) })

export const updateGitRepository = (id, data) =>
  apiFetch(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(data) })

export const deleteGitRepository = (id) =>
  apiFetch(`${BASE}/${id}`, { method: 'DELETE' })

/** Fetch and load the branch's latest commit now. */
export const syncGitRepository = (id) =>
  apiFetch(`${BASE}/${id}/sync`, { method: 'POST' })

/** The directories and files on the branch the repository follows, as its git host lists them now. */
export const fetchGitRepositoryTree = (id) => apiFetch(`${BASE}/${id}/tree`)

/** Send a file to the repository as a merge request into the branch it follows. */
export const createMergeRequest = (id, data) =>
  apiFetch(`${BASE}/${id}/merge_requests`, { method: 'POST', body: JSON.stringify(data) })

/** The merge requests that wait to be merged in the repositories that take them, the newest first. */
export const fetchOpenMergeRequests = () => apiFetch(`${BASE}/merge_requests`)
