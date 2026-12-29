import { HAIRS, SIDE, SKINS, canvas, hexMix, outlined, seedOf } from './pixels.mjs'

const LINE = '#16121f'
const GOLD = '#f3c94b'
const STEEL = '#dfe7f2'
const WOOD = '#8a5a34'
const JUMP = 2
const LONG = ['long', 'wavy', 'bob', 'braids']
const HIGH = ['quiff', 'messy', 'curly', 'afro', 'short']

const TOOLS = {
  sword: box => {
    box(18, 5, 2, 8, STEEL)
    box(17, 13, 4, 1, GOLD)
    box(18, 14, 2, 2, WOOD)
  },
  staff: box => {
    box(18, 7, 1, 14, WOOD)
    box(17, 4, 3, 3, '#5df2ff')
    box(17, 4, 1, 1, '#ffffff')
  },
  wrench: box => {
    box(18, 9, 2, 7, '#9aa6b8')
    for (const x of [17, 20]) box(x, 6, 1, 3, STEEL)
    box(17, 8, 4, 1, STEEL)
  },
  bow: box => {
    box(19, 7, 1, 10, WOOD)
    box(18, 6, 1, 1, WOOD)
    box(18, 17, 1, 1, WOOD)
    box(17, 7, 1, 10, STEEL)
  },
  clipboard: box => {
    box(16, 11, 5, 6, WOOD)
    box(17, 12, 3, 4, '#ffffff')
    box(17, 13, 2, 1, '#8b8f98')
    box(18, 11, 1, 1, STEEL)
  },
  banner: box => {
    box(17, 3, 1, 18, WOOD)
    box(18, 4, 4, 5, '#c23b3b')
    box(19, 5, 2, 2, GOLD)
  },
}
const JOBS = { suit: 'banner', lanyard: 'clipboard', blazer: 'sword', hoodie: 'wrench' }
const FREE = ['sword', 'staff', 'wrench', 'bow']

const WORN = {
  glasses: box => {
    box(8, 8, 8, 1, LINE)
    for (const x of [9, 13]) box(x, 7, 2, 1, STEEL)
  },
  shades: box => box(8, 7, 8, 2, LINE),
  headphones: box => {
    box(8, 2, 8, 1, STEEL)
    for (const x of [6, 16]) box(x, 6, 2, 3, '#d8495b')
  },
  bandana: box => {
    box(7, 5, 10, 1, '#c23b3b')
    box(5, 6, 2, 2, '#c23b3b')
  },
  cap: box => {
    box(8, 2, 8, 3, '#3f7fd1')
    box(7, 5, 11, 1, '#2c5c9c')
  },
  crown: box => {
    box(8, 2, 8, 2, GOLD)
    for (const x of [8, 11, 15]) box(x, 1, 1, 1, GOLD)
    box(12, 2, 1, 1, '#d8495b')
  },
  earring: box => box(16, 9, 1, 1, GOLD),
  earrings: box => {
    for (const x of [7, 16]) box(x, 9, 1, 1, GOLD)
  },
}

export function drawHero(look) {
  const { gender, skin: tone, hair, hairColor, beard, clothes, extras = [] } = look
  const { color, isGlancing } = look
  const { cells, box } = canvas()
  const seed = seedOf(look)
  const [skin, shade] = SKINS[tone]
  const [low, high] = HAIRS[hairColor]
  const locks = hexMix(low, high, 0.55)
  const cloth = clothes === 'suit' ? '#2c3550' : hexMix(color, '#ffffff', 0.25)
  const deep = hexMix(cloth, LINE, 0.4)

  if (LONG.includes(hair)) box(6, 5, 12, hair === 'bob' ? 6 : 9, low)
  if (hair === 'ponytail') box(4, 5, 3, 7, locks)
  if (hair === 'bun') box(10, 1, 4, 2, locks)
  if (gender === 'female') {
    box(9, 12, 6, 3, cloth)
    box(8, 15, 8, 3, cloth)
    box(8, 17, 8, 1, deep)
    for (const x of [9, 13]) box(x, 18, 2, 2, skin)
  } else {
    box(8, 12, 8, 5, cloth)
    box(8, 16, 8, 1, WOOD)
    box(11, 16, 2, 1, GOLD)
    for (const x of [8, 13]) box(x, 17, 3, 3, deep)
  }
  for (const x of [8, 13]) box(x, 20, 3, 2, WOOD)
  box(6, 12, 2, 4, deep)
  box(16, 12, 2, 2, deep)
  box(6, 16, 2, 1, skin)
  box(16, 14, 2, 1, skin)
  box(11, 12, 2, 2, clothes === 'suit' ? '#c23b3b' : shade)

  box(8, 4, 8, 7, skin)
  box(7, 5, 10, 5, skin)
  box(9, 11, 6, 1, shade)
  for (const x of [9, 13]) {
    box(x, 7, 2, 2, '#ffffff')
    box(isGlancing ? x : x + 1, 7, 1, 2, LINE)
  }
  if (gender === 'female') for (const x of [8, 15]) box(x, 9, 1, 1, '#ef8f94')
  if (beard && beard !== 'stubble') {
    if (beard === 'full') box(7, 9, 10, 2, locks)
    else box(10, 9, 4, 1, locks)
    if (beard !== 'moustache') box(9, 10, 6, 2, locks)
  } else if (beard) box(8, 10, 8, 1, shade)
  box(11, 10, 2, 1, gender === 'female' ? '#b5424f' : '#5a2a20')

  if (hair !== 'bald') {
    box(8, 3, 8, hair === 'buzz' ? 2 : 3, locks)
    box(7, 4, 10, hair === 'buzz' ? 1 : 2, locks)
    if (hair !== 'buzz') {
      box(7, 6, 1, 2, locks)
      box(16, 6, 1, 2, locks)
      box(9, 3, 4, 1, high)
    }
  }
  if (HIGH.includes(hair)) for (const x of [7, 10, 13, 15]) box(x, 2, 2, 2, locks)
  if (hair === 'afro') {
    box(8, 1, 8, 2, locks)
    for (const x of [5, 16]) box(x, 3, 3, 5, locks)
  }
  if (hair === 'fringe' || hair === 'bob') box(8, 6, 4, 1, locks)

  TOOLS[JOBS[clothes] ?? FREE[seed % FREE.length]](box)
  for (const one of extras) WORN[one]?.(box)

  const sky = hexMix(color, '#8fd3ff', 0.35)
  const leap = isGlancing ? JUMP : 0
  const posed = cells.map((_, index) => cells[index + leap * SIDE] ?? null)
  return outlined(posed, LINE, (x, y) => {
    if (y >= 22) return (x + y) % 4 === 0 ? '#7a4a2a' : '#9a6238'
    if (y === 21) return '#58b05a'
    const isCloud = (y === 4 && x < 5) || (y === 3 && x > 0 && x < 4)
    if (isCloud) return '#ffffff'
    return y > 16 + ((x * 3) % 7 > 3 ? 1 : 0) ? hexMix(sky, '#3f8a5a', 0.5) : sky
  })
}
