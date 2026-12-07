// What a filter panel is made of. A field is `{ key, label, type, section, options, hint, search }`:
//   type 'text'        a text box; its value is a string
//   type 'multiselect' a choice of several values from `options` (strings, or `{ value, label }`); its value is a list
//   type 'select'      a choice of one of `options`, or none (Any); its value is a string, empty for none
// `section` groups the fields under a heading, and `hint` is a note under the field. A field with `search: true` is the
// list's quick search: the toolbar has it too, so it is not counted or shown as an active filter.

export const emptyValue = (field) => (field.type === 'multiselect' ? [] : '')

export const isSet = (value) => (Array.isArray(value) ? value.length > 0 : value !== '' && value !== undefined && value !== null)

// The value a field has in `values`, or its empty value.
export const valueOf = (field, values) => values[field.key] ?? emptyValue(field)

// The fields with a value, the quick search left out.
export const activeFields = (fields, values) => fields.filter(f => !f.search && isSet(values[f.key]))

// Every field but the quick search emptied, as the values to set to clear the filters.
export const clearedValues = (fields) =>
  Object.fromEntries(fields.filter(f => !f.search).map(f => [f.key, emptyValue(f)]))

export const optionOf = (option) => (typeof option === 'string' ? { value: option, label: option } : option)

// What an active field shows in its chip: its values, by their labels.
export function describeValue(field, value) {
  const labels = new Map((field.options ?? []).map(optionOf).map(o => [o.value, o.label]))
  if (!Array.isArray(value)) return labels.get(value) ?? String(value)
  return value.map(v => labels.get(v) ?? v).join(', ')
}
