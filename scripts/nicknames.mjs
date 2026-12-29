const CODE = /(```[\s\S]*?```|`[^`\n]*`)/

const swapTags = (text, names) => {
  const known = Object.keys(names).sort((one, two) => two.length - one.length)
  if (!known.length) return text
  const words = known.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const tags = new RegExp(`(?<![\\p{L}\\p{N}_@/.])@(${words})(?![-_]?[\\p{L}\\p{N}])`, 'giu')
  return text
    .split(CODE)
    .map((part, index) =>
      index % 2
        ? part
        : part.replace(tags, (tag, name) => `@${names[name.toLowerCase()] ?? tag.slice(1)}`),
    )
    .join('')
}

export const withNicknames = (text, nicknames) => swapTags(text, nicknames)

export const withRealNames = (text, nicknames, members) => {
  const taken = new Set(members.map(name => name.toLowerCase()))
  const real = Object.entries(nicknames)
    .map(([name, nickname]) => [
      nickname.toLowerCase(),
      members.find(one => one.toLowerCase() === name) ?? name,
    ])
    .filter(([nickname]) => !taken.has(nickname))
  return swapTags(text, Object.fromEntries(real))
}
