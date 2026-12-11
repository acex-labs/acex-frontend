const FIELDS = ['created_by', 'updated_by', 'created_at', 'updated_at']

// Whether the backend has put a name or a time on the object. Objects from before it recorded them have none, and so
// do the ones that a plugin keeps elsewhere.
export function hasAudit(item) {
  return FIELDS.some(key => item?.[key])
}

// When and by whom the object was last changed. A new object counts as changed by its creator. A node has no
// `updated_at` until it is edited, so its creation time stands in when the backend named an updater.
export function lastChange(item) {
  const at = item?.updated_at ?? (item?.updated_by ? item.created_at : null)
  return at ? { at, by: item.updated_by ?? null } : null
}

// The object as an edit form starts from it, without what the backend fills in. It would be ignored if sent back, but
// a form that saves the whole object should not send what the user cannot edit.
export function withoutAudit(item) {
  return Object.fromEntries(Object.entries(item).filter(([key]) => !FIELDS.includes(key)))
}
