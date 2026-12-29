import { EXTRAS } from './extras.mjs'
import { HAIRS, SIDE, SKINS, canvas, hexMix, repainted, seedOf, without } from './pixels.mjs'

const NEONS = {
  black: ['#3b1a78', '#8f4dff'],
  brown: ['#a3195b', '#ff4fa0'],
  chestnut: ['#b3341c', '#ff7a3d'],
  ginger: ['#c2410c', '#ffa02e'],
  blond: ['#a89a12', '#f7f04a'],
  grey: ['#4a6f8f', '#a8e6ff'],
  white: ['#9fb4d8', '#ffffff'],
  blue: ['#0f5fd0', '#33d6ff'],
  pink: ['#b81d8a', '#ff5fd2'],
  green: ['#0c8f55', '#3dff9e'],
}
const GLOWS = ['#25f4ee', '#ff3d9a', '#f9f04a', '#4dff88']
const GLITCHES = { 5: 2, 6: 2, 13: -2, 14: -2, 18: 1 }
const NIGHT = '#0d0a1f'
const COAT = '#1b1a2b'
const CHROME = '#aeb9cc'
const TOWERS = [9, 9, 6, 6, 6, 11, 11, 4, 4, 13, 13, 13, 13, 12, 12, 7, 7, 7, 10, 10, 5, 5, 5, 8]

const IMPLANTS = [
  (box, glow) => {
    box(16, 8, 1, 6, CHROME)
    box(14, 9, 3, 1, CHROME)
    box(14, 12, 3, 1, CHROME)
    box(14, 10, 2, 2, glow)
  },
  (box, glow) => {
    box(7, 13, 3, 1, glow)
    box(7, 14, 1, 3, glow)
    box(9, 14, 1, 1, glow)
  },
  (box, glow) => {
    box(14, 14, 3, 3, CHROME)
    box(15, 15, 1, 1, glow)
    box(17, 11, 1, 3, CHROME)
  },
  (box, glow) => {
    for (const x of [8, 15]) box(x, 12, 1, 3, glow)
  },
]

export function drawCyberpunk(look, drawClassic) {
  const { skin: tone, hair, hairColor, extras = [], color, isGlancing } = look
  const seed = seedOf(look)
  const glow = GLOWS[(seed + (isGlancing ? 1 : 0)) % GLOWS.length]
  const [skin, shade] = SKINS[tone]
  const [dark, light] = HAIRS[hairColor]
  const [low, high] = NEONS[hairColor]
  const base = drawClassic({ ...look, extras: [], clothes: 'tee' })
  const { cells, box } = canvas(
    repainted(without(base, color), {
      [dark]: hexMix(low, high, 0.35),
      [light]: high,
      [skin]: hexMix(skin, '#8a6cff', 0.12),
      [shade]: hexMix(shade, '#5a2fd0', 0.3),
    }),
  )
  const has = one => extras.includes(one)

  if (['short', 'quiff', 'messy', 'curly', 'parted', 'bob', 'fringe'].includes(hair)) {
    box(17, 5, 2, 5, hexMix(low, NIGHT, 0.6))
    box(17, 7, 1, 1, glow)
  }
  box(3, 20, 18, 4, COAT)
  box(6, 18, 3, 4, COAT)
  box(15, 18, 3, 4, COAT)
  box(6, 18, 1, 4, glow)
  box(17, 18, 1, 4, glow)
  box(11, 21, 2, 3, hexMix(glow, COAT, 0.4))
  box(3, 22, 3, 1, glow)
  IMPLANTS[Math.floor(seed / 4) % IMPLANTS.length](box, glow)
  if (has('glasses') || has('shades')) {
    box(5, 9, 14, 4, NIGHT)
    box(6, 10, 12, 2, glow)
    box(7, 10, 4, 1, '#ffffff')
  }
  if (has('headphones')) {
    box(6, 1, 12, 2, CHROME)
    for (const x of [3, 18]) {
      box(x, 7, 3, 6, COAT)
      box(x + 1, 8, 1, 4, glow)
    }
  }
  for (const one of extras)
    if (['bandana', 'cap', 'crown', 'earring', 'earrings'].includes(one)) EXTRAS[one](box)

  const scene = cells.map((cell, index) => {
    if (cell) return cell
    const [x, y] = [index % SIDE, Math.floor(index / SIDE)]
    if (y < TOWERS[x]) return hexMix(NIGHT, color, 0.15 + (y / SIDE) * 0.9)
    return (x * 5 + y * 3) % 7 === 0 ? hexMix(glow, NIGHT, 0.35) : NIGHT
  })
  if (!isGlancing) return scene
  return scene.map((_, index) => {
    const [x, y] = [index % SIDE, Math.floor(index / SIDE)]
    const by = GLITCHES[y] ?? 0
    return scene[y * SIDE + ((x + by + SIDE) % SIDE)]
  })
}
