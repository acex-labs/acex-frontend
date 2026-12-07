// The query string for `params`. A blank value is left out. A list is one parameter for each value
// (`site=hq&site=lund`), which is how the server reads several values of a filter.
export function buildQs(params) {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const each of Array.isArray(value) ? value : [value]) {
      if (each !== undefined && each !== null && each !== '') qs.append(key, each)
    }
  }
  return qs.toString()
}
