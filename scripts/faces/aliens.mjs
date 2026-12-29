import { EXTRAS } from './extras.mjs'
import { SIDE, canvas, hexMix, outlined, seedOf, without } from './pixels.mjs'

const LINE = '#140f24'
const HIDES = {
  black: '#6b5bd6',
  brown: '#c46a3f',
  chestnut: '#d94f6b',
  ginger: '#ff8a3d',
  blond: '#e6d13f',
  grey: '#9fb3b8',
  white: '#cfe8e2',
  blue: '#3f9df0',
  pink: '#f06ac0',
  green: '#5fd068',
}

const eye = (box, x, y, by) => {
  box(x, y, 4, 4, '#ffffff')
  box(x + 1 - by, y + 1, 2, 2, LINE)
}

const KINDS = [
  (box, { hide, dark, by }) => {
    box(7, 2, 10, 1, hide)
    box(5, 3, 14, 2, hide)
    box(4, 5, 16, 7, hide)
    box(5, 12, 14, 2, hide)
    box(7, 14, 10, 3, hide)
    box(9, 17, 6, 2, hide)
    box(6, 8, 4, 2, LINE)
    box(7, 10, 4, 2, LINE)
    box(14, 8, 4, 2, LINE)
    box(13, 10, 4, 2, LINE)
    for (const x of [8, 15]) box(x - by, 8, 1, 2, '#ffffff')
    box(10, 16, 4, 1, dark)
  },
  (box, { hide, dark, pale, by }) => {
    box(11, 1, 2, 4, dark)
    box(10, 0, 4, 2, pale)
    box(6, 4, 12, 2, hide)
    box(5, 6, 14, 11, hide)
    box(7, 17, 10, 2, hide)
    box(8, 7, 8, 6, '#ffffff')
    box(10 - by * 2, 8, 4, 4, dark)
    box(11 - by * 2, 9, 2, 2, LINE)
    box(8, 14, 8, 2, LINE)
    for (const x of [9, 13]) box(x, 14, 1, 1, '#ffffff')
  },
  (box, { hide, dark, pale, by }) => {
    for (const x of [6, 16]) {
      box(x, 2, 2, 4, dark)
      box(x - 1, 0, 3, 3, pale)
    }
    box(6, 5, 12, 1, hide)
    box(4, 6, 16, 11, hide)
    box(6, 17, 12, 2, hide)
    eye(box, 5, 9, by)
    eye(box, 10, 7, by)
    eye(box, 15, 9, by)
    box(9, 14, 6, 1, LINE)
    box(8, 13, 1, 1, LINE)
    box(15, 13, 1, 1, LINE)
    for (const [x, y] of [
      [6, 15],
      [17, 14],
      [15, 16],
    ])
      box(x, y, 1, 1, dark)
  },
  (box, { hide, dark, pale, by }) => {
    box(8, 1, 8, 1, hide)
    box(6, 2, 12, 2, hide)
    box(5, 4, 14, 10, hide)
    box(8, 2, 4, 1, pale)
    eye(box, 7, 8, by)
    eye(box, 13, 8, by)
    for (const [index, x] of [4, 7, 10, 13, 16, 19].entries()) {
      const height = [6, 8, 5, 7, 6, 5][index]
      box(x, 13, 2, height, index % 2 ? hide : dark)
      box(x, 13 + height - 2, 1, 1, pale)
    }
  },
]

export function drawAlien(look, drawClassic) {
  const { hairColor, extras = [], color, isGlancing } = look
  const hide = HIDES[hairColor]
  const dark = hexMix(hide, LINE, 0.4)
  const { cells, box } = canvas(without(drawClassic({ ...look, hair: 'bald', extras: [] }), color))
  box(0, 0, SIDE, 18, null)
  box(9, 18, 6, 2, dark)
  KINDS[Math.floor(seedOf(look) / 2) % KINDS.length](box, {
    hide,
    dark,
    pale: hexMix(hide, '#ffffff', 0.5),
    by: isGlancing ? 1 : 0,
  })
  for (const one of extras) if (!['freckles', 'wrinkles'].includes(one)) EXTRAS[one](box)

  const space = hexMix(color, '#0b0820', 0.75)
  return outlined(cells, LINE, (x, y) => {
    const spot = (x * 37 + y * 101 + x * y * 7) % 53
    return spot === 0 ? '#ffffff' : spot === 1 ? hexMix(color, '#ffffff', 0.3) : space
  })
}
