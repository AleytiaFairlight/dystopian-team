export const MAX_BRIEF = 10_000

const SHOWN = 3_000

const same = (one, two) => one.toLowerCase() === two.toLowerCase()

const linesOf = text => text.split('\n').filter(line => line.trim())

export function changesIn(before, after) {
  const old = linesOf(before)
  const now = linesOf(after)
  const kept = Array.from({ length: old.length + 1 }, () => new Array(now.length + 1).fill(0))
  for (let one = old.length - 1; one >= 0; one--)
    for (let two = now.length - 1; two >= 0; two--)
      kept[one][two] =
        old[one] === now[two]
          ? kept[one + 1][two + 1] + 1
          : Math.max(kept[one + 1][two], kept[one][two + 1])

  const changes = []
  let one = 0
  let two = 0
  while (one < old.length || two < now.length) {
    if (old[one] !== undefined && old[one] === now[two]) {
      one++
      two++
    } else if (two >= now.length || (one < old.length && kept[one + 1][two] >= kept[one][two + 1]))
      changes.push(`- ${old[one++]}`)
    else changes.push(`+ ${now[two++]}`)
  }
  return changes
}

export function briefNews({ briefs, name, read }) {
  const last = briefs.at(-1)
  if (!last || last.key === read) return null
  const start = briefs.findIndex(({ key }) => key === read) + 1
  if (!start) return same(last.from, name) ? null : { isNew: true, steps: [] }

  const steps = []
  let before = briefs[start - 1].text
  for (const { from, key, line, text } of briefs.slice(start)) {
    const step = steps.at(-1)
    if (step && same(step.from, from) && !same(from, 'user'))
      Object.assign(step, { key, line, after: text })
    else steps.push({ from, key, line, before, after: text })
    before = text
  }

  const others = steps
    .filter(({ from }) => !same(from, name))
    .map(({ from, key, line, before: old, after }) => ({
      from,
      key,
      line,
      changes: changesIn(old, after),
    }))
    .filter(({ changes }) => changes.length)
  return others.length ? { isNew: false, steps: others } : null
}

const inside = text => `<changes>\n${text.replace(/<\/(?=\s*changes)/gi, '< /')}\n</changes>`

export function briefLines({ isNew, steps }, name, whoIs = ({ from }) => from) {
  const command = `brief --from "${name}"`
  if (isNew)
    return [
      `The team has a brief that you haven't read. Read it before you go on, with: ${command}`,
    ]
  return steps.map(step => {
    const changes = step.changes.join('\n')
    const start = `${whoIs(step)} changed the brief`
    return changes.length > SHOWN
      ? `${start} in many places. Read it again, with: ${command}`
      : `${start}. Lines with - are gone, lines with + are new:\n${inside(changes)}`
  })
}
