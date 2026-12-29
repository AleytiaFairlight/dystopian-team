import { EXTRAS } from './extras.mjs'
import { HAIRS, INK, canvas, hexMix, outlined, seedOf, without } from './pixels.mjs'

const CREAM = '#fff3df'
const PINK = '#f09aa8'
const HATS = ['cap', 'headphones', 'bandana']

const round = (box, fur) => {
  box(7, 4, 10, 1, fur)
  box(5, 5, 14, 2, fur)
  box(4, 7, 16, 9, fur)
  box(5, 16, 14, 2, fur)
  box(7, 18, 10, 1, fur)
}

const plainEyes = (box, { eyes, by }) => {
  for (const x of [7, 14]) {
    box(x, 9, 3, 3, INK)
    box(x + 1 - by, 9, 2, 2, eyes)
    box(x + 1 - by, 9, 1, 1, '#ffffff')
  }
}

const bulgingEyes = (box, { fur, by }) => {
  for (const x of [4, 14]) {
    box(x, 3, 6, 6, fur)
    box(x + 1, 4, 4, 4, '#ffffff')
    box(x + 2 - by, 5, 2, 3, INK)
  }
}

const KINDS = {
  cat: (box, ink) => {
    for (const [x, inner] of [
      [4, 5],
      [15, 17],
    ]) {
      box(x + 1, 2, 2, 1, ink.fur)
      box(x, 3, 5, 4, ink.fur)
      box(inner, 4, 2, 2, PINK)
    }
    round(box, ink.fur)
    for (const x of [9, 11, 14]) box(x, 4, 1, 3, ink.dark)
    plainEyes(box, ink)
    box(8, 13, 8, 4, ink.pale)
    box(11, 13, 2, 1, PINK)
    box(11, 14, 1, 2, INK)
    for (const x of [9, 13]) box(x, 16, 2, 1, INK)
    for (const y of [13, 15]) {
      box(2, y, 4, 1, ink.dark)
      box(18, y, 4, 1, ink.dark)
    }
  },
  fox: (box, ink) => {
    for (const x of [3, 16]) {
      box(x + 1, 1, 2, 2, INK)
      box(x, 3, 5, 5, ink.fur)
      box(x + 1, 4, 2, 3, CREAM)
    }
    box(6, 4, 12, 2, ink.fur)
    box(4, 6, 16, 6, ink.fur)
    box(5, 12, 14, 3, CREAM)
    box(7, 15, 10, 2, CREAM)
    box(9, 17, 6, 1, CREAM)
    box(9, 10, 6, 4, ink.fur)
    box(10, 14, 4, 2, ink.fur)
    plainEyes(box, ink)
    box(11, 15, 2, 2, INK)
  },
  frog: (box, ink) => {
    round(box, ink.fur)
    bulgingEyes(box, ink)
    box(6, 13, 12, 5, ink.pale)
    box(5, 13, 14, 1, INK)
    box(4, 12, 1, 1, INK)
    box(19, 12, 1, 1, INK)
    for (const x of [10, 13]) box(x, 10, 1, 1, ink.dark)
    for (const x of [5, 17]) box(x, 11, 2, 1, PINK)
  },
  owl: (box, ink) => {
    for (const x of [4, 17]) box(x, 2, 3, 4, ink.dark)
    round(box, ink.fur)
    for (const x of [5, 12]) {
      box(x, 7, 7, 7, ink.hasGlasses ? INK : ink.pale)
      box(x + 1, 8, 5, 5, '#f7c948')
      box(x + 2 - ink.by, 9, 3, 3, INK)
      box(x + 2 - ink.by, 9, 1, 1, '#ffffff')
    }
    box(11, 12, 2, 3, '#e08a2e')
    for (const [x, y] of [
      [7, 16],
      [10, 17],
      [13, 16],
      [16, 17],
    ])
      box(x, y, 2, 1, ink.dark)
  },
  bear: (box, ink) => {
    for (const x of [3, 16]) {
      box(x, 2, 5, 5, ink.fur)
      box(x + 1, 3, 3, 3, ink.pale)
    }
    round(box, ink.fur)
    plainEyes(box, ink)
    box(8, 12, 8, 5, ink.pale)
    box(10, 12, 4, 2, INK)
    box(11, 14, 2, 2, INK)
    box(9, 16, 6, 1, INK)
  },
  rabbit: (box, ink) => {
    for (const x of [6, 14]) {
      box(x, 0, 4, 7, ink.fur)
      box(x + 1, 1, 2, 5, PINK)
    }
    round(box, ink.fur)
    plainEyes(box, ink)
    box(8, 13, 8, 3, ink.pale)
    box(11, 13, 2, 1, PINK)
    box(9, 15, 6, 1, INK)
    box(11, 16, 2, 2, '#ffffff')
  },
}

const SPECIES = Object.values(KINDS)

export function drawCritter(look, drawClassic) {
  const { hairColor, eyes = '#3a2a1e', extras = [], color, isGlancing } = look
  const [low, high] = HAIRS[hairColor]
  const fur = hexMix(low, high, 0.75)
  const { cells, box } = canvas(without(drawClassic({ ...look, hair: 'bald', extras: [] }), color))
  box(0, 0, 24, 18, null)
  box(9, 18, 6, 2, low)
  const paint = SPECIES[Math.floor(seedOf(look) / 3) % SPECIES.length]
  const ink = {
    fur,
    dark: hexMix(low, INK, 0.25),
    pale: hexMix(fur, CREAM, 0.72),
    eyes: hexMix(eyes, '#7fd1ff', 0.3),
    by: isGlancing ? 1 : 0,
    hasGlasses: extras.includes('glasses'),
  }
  paint(box, ink)
  const drawnAlready = ['freckles', 'wrinkles', ...(paint === KINDS.owl ? ['glasses'] : [])]
  for (const one of extras) if (!drawnAlready.includes(one)) EXTRAS[one](box)
  if (paint === KINDS.frog && extras.some(one => HATS.includes(one))) bulgingEyes(box, ink)
  return outlined(cells, INK, () => color)
}
