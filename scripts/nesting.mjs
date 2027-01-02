export const nestedIn = (categories, name) =>
  categories
    .filter(({ parent }) => parent === name)
    .flatMap(one => [one, ...nestedIn(categories, one.name)])

export const wayTo = (categories, name) => {
  const parent = categories.find(one => one.name === name)?.parent
  return parent ? [...wayTo(categories, parent), name] : [name]
}

export const pathOf = (categories, name) => wayTo(categories, name).join(' / ')
