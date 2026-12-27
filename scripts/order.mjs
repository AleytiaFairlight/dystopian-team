export const placeIn = sections => {
  const names = sections.map(name => name.toLowerCase())
  return name => {
    const place = names.indexOf(name.toLowerCase())
    return place < 0 ? names.length : place
  }
}
