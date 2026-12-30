export const MAX_PINS = 3

export const pinsAfter = (pins = [], { type, post, from, at, final, replaces }) => {
  const others = pins.filter(one => one.post !== post)
  if (type === 'unpin') return others
  return [
    ...others.map(one => (one.post === replaces ? { ...one, replacedBy: post } : one)),
    { post, by: from, at, ...(final && { final }) },
  ]
}

export const livePins = thread => (thread.pins ?? []).filter(one => !one.replacedBy)

export const pinnedFirst = (thread, count) => {
  const pins = livePins(thread).map(one => one.post)
  const places = Array.from({ length: count }, (_, index) => index + 1)
  return [...pins, ...places.filter(one => !pins.includes(one))]
}

export const edited = (post, { text, title, from, at, line, key }) => {
  const { text: before, title: name, edited: last, versions = [] } = post
  const old = { text: before, by: last?.by ?? post.from, at: last?.at ?? post.at }
  return {
    ...post,
    text: text ?? before,
    ...(title && { title }),
    versions: [...versions, { ...old, ...(title && { title: name }) }],
    edited: { by: from, at, line, key, version: versions.length + 2 },
  }
}
