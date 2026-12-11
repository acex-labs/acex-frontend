// Observed lines the driver couldn't parse, each under the headers of the blocks it sits in. A header
// is written once for a run of lines sharing it, flagged as context when it's only there for that.
//
// A line the driver recognised by shape but could not read carries `reason`: one or more notes of the
// form `'<pattern>': {<field>} cannot read '<text>' (<error>)`, joined by "; ". A line no pattern fits has none.
export function unparsedRows(unmatched) {
  const out = []
  let open = []  // the context written so far: headers and unparsed lines the next line may sit under
  for (const { line, parents, reason } of unmatched) {
    let shared = 0
    while (shared < parents.length && shared < open.length && parents[shared] === open[shared]) shared++
    parents.slice(shared).forEach(header => out.push({ text: header, context: true }))
    out.push({ text: line, context: false, reasons: parseReasons(reason) })
    open = [...parents, line]
  }
  return out
}

const NOTE = /^(.*?): \{(\w+)\} cannot read (.*) \((.*)\)$/

// What a reason says, per note: `summary` for anyone, `detail` for whoever is chasing the driver. A note in
// another shape is shown as it is.
export function parseReasons(reason) {
  if (!reason) return []
  return reason.split('; ').map(note => {
    const m = NOTE.exec(note)
    return m
      ? { summary: `${m[3]} could not be read: ${m[4]}`, detail: `${m[2]} in ${m[1]}` }
      : { summary: note, detail: null }
  })
}

export const unparsedText = (unmatched) =>
  unparsedRows(unmatched)
    .map(r => (r.reasons?.length ? `${r.text}   # ${r.reasons.map(n => n.summary).join('; ')}` : r.text))
    .join('\n')
