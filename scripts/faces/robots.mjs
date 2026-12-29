import { EXTRAS } from './extras.mjs'
import { HAIRS, SIDE, canvas, hexMix, outlined, seedOf } from './pixels.mjs'

const LINE = '#14151d'
const SCREEN = '#10131f'
const LIGHTS = ['#5df2ff', '#7dff9b', '#ffd35c', '#ff7d9c', '#c79bff']
const WORN = ['headphones', 'bandana', 'cap', 'crown']

const HEADS = [
  box => ({
    fill: shade => {
      box(5, 5, 14, 13, shade)
    },
    shine: shade => box(6, 5, 11, 1, shade),
  }),
  box => ({
    fill: shade => {
      box(7, 4, 10, 1, shade)
      box(6, 5, 12, 1, shade)
      box(5, 6, 14, 11, shade)
      box(6, 17, 12, 1, shade)
    },
    shine: shade => box(8, 4, 7, 1, shade),
  }),
  box => ({
    fill: shade => {
      box(5, 5, 14, 9, shade)
      box(7, 14, 10, 4, shade)
    },
    shine: shade => box(6, 5, 11, 1, shade),
  }),
  box => ({
    fill: shade => {
      box(8, 3, 8, 1, shade)
      box(6, 4, 12, 2, shade)
      box(4, 6, 16, 10, shade)
      box(6, 16, 12, 2, shade)
    },
    shine: shade => box(9, 3, 5, 1, shade),
  }),
]

const TOPS = [
  (box, metal, light) => {
    box(11, 2, 2, 3, metal)
    box(11, 0, 2, 2, light)
  },
  (box, metal, light) => {
    for (const x of [6, 16]) {
      box(x, 2, 1, 4, metal)
      box(x, 1, 1, 1, light)
    }
  },
  (box, metal, light) => {
    box(9, 2, 6, 2, light)
    box(8, 4, 8, 1, metal)
  },
  (box, metal) => {
    for (const x of [8, 11, 14]) box(x, 1, 2, 4, metal)
  },
]

const happyEyes = (box, light) => {
  for (const x of [8, 14]) {
    box(x, 9, 2, 1, light)
    box(x - 1, 10, 1, 1, light)
    box(x + 2, 10, 1, 1, light)
  }
}

const wideEyes = (box, light) => {
  for (const x of [7, 14]) box(x, 9, 3, 3, light)
}

const EYES = [
  [
    (box, light) => {
      for (const x of [8, 14]) box(x, 9, 2, 3, light)
    },
    happyEyes,
  ],
  [
    (box, light) => {
      wideEyes(box, light)
      for (const x of [8, 15]) box(x, 10, 1, 1, SCREEN)
    },
    happyEyes,
  ],
  [
    (box, light) => {
      box(7, 10, 10, 1, hexMix(light, SCREEN, 0.6))
      box(11, 9, 3, 3, light)
    },
    (box, light) => {
      box(7, 10, 10, 1, hexMix(light, SCREEN, 0.6))
      box(14, 9, 3, 3, light)
    },
  ],
  [happyEyes, wideEyes],
]

const MOUTHS = {
  smile: (box, light) => {
    box(10, 16, 4, 1, light)
    box(9, 15, 1, 1, light)
    box(14, 15, 1, 1, light)
  },
  flat: (box, light) => box(9, 15, 6, 1, light),
  grin: (box, light) => {
    box(8, 14, 8, 3, SCREEN)
    for (const x of [8, 10, 12, 14]) box(x, 15, 1, 1, light)
  },
  smirk: (box, light) => {
    box(10, 16, 4, 1, light)
    box(14, 15, 1, 1, light)
  },
}

export function drawRobot(look) {
  const { hairColor, clothes, mouth = 'smile', extras = [], color, isGlancing } = look
  const { cells, box } = canvas()
  const seed = seedOf(look)
  const one = (list, step) => list[Math.floor(seed / step) % list.length]
  const [low, high] = HAIRS[hairColor]
  const metal = hexMix(hexMix(low, high, 0.6), '#aeb6c4', 0.4)
  const dark = hexMix(metal, LINE, 0.4)
  const shine = hexMix(metal, '#ffffff', 0.5)
  const light = one(LIGHTS, 1)
  const head = one(HEADS, 5)(box)
  const isBare = !extras.some(name => WORN.includes(name))

  if (isBare) one(TOPS, 20)(box, dark, isGlancing ? '#ffffff' : light)
  box(9, 18, 6, 2, dark)
  box(10, 18, 1, 2, metal)
  box(13, 18, 1, 2, metal)
  box(4, 20, 16, 4, metal)
  box(3, 21, 18, 3, metal)
  box(5, 20, 14, 1, shine)
  if (clothes === 'suit') {
    box(9, 20, 6, 4, '#f2f2f4')
    box(11, 20, 2, 4, '#c23b3b')
  } else {
    box(9, 21, 6, 3, SCREEN)
    box(isGlancing ? 13 : 10, 22, 1, 1, light)
    box(isGlancing ? 10 : 12, 22, 2, 1, dark)
  }
  for (const x of [3, 19]) box(x, 9, 2, 4, dark)
  head.fill(metal)
  box(17, 8, 1, 7, dark)
  head.shine(shine)
  box(6, 8, 12, 5, SCREEN)
  one(EYES, 80)[isGlancing ? 1 : 0](box, light)
  MOUTHS[mouth](box, mouth === 'grin' ? light : LINE)
  for (const name of extras) {
    if (['glasses', 'shades'].includes(name)) box(5, 7, 14, 1, '#f3c94b')
    if (WORN.includes(name) || name.startsWith('earring')) EXTRAS[name](box)
  }
  return outlined(cells, LINE, (x, y) =>
    y % 4 === 3 ? hexMix(color, '#000000', 0.18) : y >= SIDE ? LINE : color,
  )
}
