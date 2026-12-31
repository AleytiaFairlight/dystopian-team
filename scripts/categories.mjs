import { placeIn } from './order.mjs'

export const ARCHIVE = 'Archive'

const isSame = (one, two) => one.toLowerCase() === two.toLowerCase()

export const isArchive = name => isSame(name, ARCHIVE)

export const spelled = name => (isArchive(name) ? ARCHIVE : name)

export const ownIn = categories => categories.filter(({ name }) => !isArchive(name))

const aboveArchive = (categories, added) => {
  const last = categories.findLastIndex(({ parent }) => !parent)
  const place = last >= 0 && isArchive(categories[last].name) ? last : categories.length
  return [...categories.slice(0, place), ...added, ...categories.slice(place)]
}

const added = (all, { section, about, parent }) => {
  const known = all.find(({ name }) => isSame(name, section))
  const name = known?.name ?? section
  const home = !isArchive(name) && parent
  const made = { name, about, ...(home && { parent: spelled(home) }) }
  return known ? all.map(one => (one === known ? made : one)) : aboveArchive(all, [made])
}

const ordered = (all, { sections }) => {
  const placeOf = placeIn(sections)
  return [...all].sort((one, two) => placeOf(one.name) - placeOf(two.name))
}

const isDropped = (name, sections) => !isArchive(name) && sections.some(one => isSame(one, name))

export const categoriesIn = events =>
  events.reduce(
    (all, event) => {
      if (event.type === 'category' && event.section) return added(all, event)
      if (event.type === 'order' && event.sections) return ordered(all, event)
      if (event.type === 'category-drop' && event.sections)
        return all.filter(({ name }) => !isDropped(name, event.sections))
      return all
    },
    [{ name: ARCHIVE, about: 'Finished threads, out of the way' }],
  )

export const homeAfter = (name, { sections, to }) =>
  sections && isDropped(name, sections) ? spelled(to ?? ARCHIVE) : name

export const topsOf = (categories, used) => {
  const loose = [...new Set(used)].filter(name => !categories.some(one => one.name === name))
  return aboveArchive(
    categories.filter(({ parent }) => !parent),
    loose.map(name => ({ name })),
  )
}
