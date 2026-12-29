import { SIDE, hexMix, parse, seedOf } from './pixels.mjs'

const TUBES = [
  ['#04140a', '#4dff88'],
  ['#170d02', '#ffb52e'],
]

const brightness = color => {
  const [red, green, blue] = parse(color)
  return (red * 0.299 + green * 0.587 + blue * 0.114) / 255
}

export function inPhosphor(cells, look) {
  const [dark, glow] = TUBES[seedOf(look) % TUBES.length]
  return cells.map((cell, index) => {
    const isLine = Math.floor(index / SIDE) % 2 === 1
    const light =
      cell === look.color ? 0.04 : 0.14 + Math.round(brightness(cell) ** 1.7 * 6) * 0.143
    return hexMix(dark, glow, isLine ? light * 0.78 : light)
  })
}
