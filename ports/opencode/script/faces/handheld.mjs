import { outlined, parse, without } from './pixels.mjs'

const GREENS = ['#0f380f', '#306230', '#8bac0f', '#c4d63c']
const STEPS = [58, 122, 196]

const brightness = color => {
  const [red, green, blue] = parse(color)
  return red * 0.299 + green * 0.587 + blue * 0.114
}

export const inGreens = (cells, backdrop) =>
  outlined(
    without(cells, backdrop).map(
      cell => cell && GREENS[STEPS.filter(step => brightness(cell) >= step).length],
    ),
    GREENS[0],
    () => GREENS[2],
  )
