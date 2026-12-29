import { HAIRS, INK, SIDE, SKINS, canvas, hexMix } from './pixels.mjs'

const TEXEL = 2
const LEFT = 4
const TOP = 3
const LONG = ['long', 'wavy', 'bob', 'braids', 'ponytail']
const HIGH = ['afro', 'curly', 'messy', 'quiff']
const GOLD = '#f3c94b'
const CLOTHES = {
  suit: ['#23293a', '#f2f2f4', '#c23b3b'],
  blazer: ['#3b3f4e', null, '#f2f2f4'],
  shirt: [null, '#f2f2f4', '#f2f2f4'],
  lanyard: ['#5a6478', '#e0a458', '#f2f2f4'],
  hoodie: [null, null, '#f2f2f4'],
  tee: [null, null, null],
}

const grain = (x, y) => ((Math.imul(x * 31 + y * 17 + 7, 2_654_435_761) >>> 13) % 5) - 2

export function drawBlocks({
  gender,
  skin: tone,
  hair,
  hairColor,
  beard,
  clothes,
  mouth = 'smile',
  eyes = '#3a2a1e',
  extras = [],
  color,
  isGlancing,
}) {
  const { cells, box } = canvas()
  const [skin, skinDark] = SKINS[tone]
  const [hairDark, hairLight] = HAIRS[hairColor]
  const locks = hexMix(hairDark, hairLight, 0.45)
  const has = one => extras.includes(one)

  const rough = (shade, x, y) => {
    const by = grain(x, y)
    return hexMix(shade, by < 0 ? '#000000' : '#ffffff', Math.abs(by) * 0.055)
  }
  const texel = (x, y, shade, isFlat, left = LEFT) =>
    box(
      left + x * TEXEL,
      TOP + y * TEXEL,
      TEXEL,
      TEXEL,
      isFlat ? shade : rough(shade, x + 9, y + 9),
    )
  const block = (x, y, width, height, shade, isFlat, left) => {
    for (let row = y; row < y + height; row++)
      for (let column = x; column < x + width; column++) texel(column, row, shade, isFlat, left)
  }
  const front = isGlancing ? LEFT - 1 : LEFT
  const onFace = (x, y, width, height, shade, isFlat) =>
    block(x, y, width, height, shade, isFlat, front)

  box(0, 0, SIDE, SIDE, color)

  const [cloth, collar, middle] = CLOTHES[clothes]
  const dyed = hexMix(color, '#ffffff', 0.35)
  const body = cloth ?? dyed
  block(-2, 8, 12, 3, body)
  for (const x of [LEFT - 1, LEFT + 16]) box(x, TOP + 16, 1, 5, hexMix(body, '#000000', 0.35))
  block(2, 8, 4, 1, collar ?? hexMix(body, '#000000', 0.2))
  block(3, 8, 2, 1, skinDark)
  if (middle) block(3, 9, 2, 2, middle)

  block(0, 0, 8, 8, skin)
  if (hair !== 'bald') {
    block(0, 0, 8, hair === 'buzz' ? 1 : 2, locks)
    if (hair !== 'buzz') {
      block(0, 2, 1, 1, locks)
      block(7, 2, 1, 1, locks)
    }
  }
  if (HIGH.includes(hair)) {
    block(1, -1, 6, 1, locks)
    if (hair === 'afro') {
      block(-1, 0, 1, 4, locks)
      block(8, 0, 1, 4, locks)
    }
    if (hair === 'quiff') block(1, -1, 2, 1, color, true)
  }
  if (hair === 'bun') block(3, -1, 2, 1, locks)
  if (['fringe', 'bob', 'parted'].includes(hair)) block(hair === 'parted' ? 4 : 1, 2, 3, 1, locks)
  if (LONG.includes(hair)) {
    block(0, 2, 1, hair === 'bob' ? 5 : 6, locks)
    block(7, 2, 1, hair === 'bob' ? 5 : 6, locks)
    if (hair !== 'bob' && hair !== 'ponytail') {
      block(0, 8, 1, 2, locks)
      block(7, 8, 1, 2, locks)
    }
    if (hair === 'ponytail') block(8, 1, 1, 5, locks)
    if (hair === 'wavy') {
      block(-1, 4, 1, 4, locks)
      block(8, 4, 1, 4, locks)
    }
  }

  const white = '#ffffff'
  for (const x of [1, 6]) onFace(x, 4, 1, 1, white, true)
  for (const x of [2, 5]) onFace(x, 4, 1, 1, eyes, true)
  if (gender === 'female') for (const x of [1, 5]) box(front + x * 2, TOP + 7, 4, 1, INK)
  else
    for (const x of [1, 5])
      box(front + x * 2, TOP + 7, 4, 1, hair === 'bald' ? '#6b6b73' : hairDark)
  onFace(3, 5, 2, 1, skinDark)

  if (beard === 'full') {
    block(0, 5, 1, 3, locks)
    block(7, 5, 1, 3, locks)
    block(1, 6, 6, 2, locks)
  }
  if (beard === 'stubble') block(1, 6, 6, 2, skinDark)
  if (beard === 'moustache') onFace(2, 6, 4, 1, locks)
  if (beard === 'goatee') {
    onFace(2, 6, 1, 2, locks)
    onFace(5, 6, 1, 2, locks)
    onFace(3, 7, 2, 1, locks)
  }
  const lip = gender === 'female' ? '#b5424f' : hexMix(skinDark, '#3f1f18', 0.55)
  const line = TOP + (beard === 'moustache' ? 14 : 13)
  box(front + 6, line, 4, 1, lip)
  if (mouth === 'smile' || mouth === 'grin') box(front + 5, line - 1, 1, 1, lip)
  if (mouth !== 'flat') box(front + 10, line - 1, 1, 1, lip)
  if (mouth === 'grin') box(front + 6, line - 1, 4, 1, white)

  if (has('freckles')) for (const x of [1, 6]) onFace(x, 5, 1, 1, skinDark, true)
  if (has('wrinkles')) for (const x of [1, 6]) box(front + x * 2, TOP + 11, 2, 1, skinDark)
  if (has('glasses')) {
    for (const x of [1, 5]) {
      box(front + x * 2 - 1, TOP + 7, 6, 1, INK)
      box(front + x * 2 - 1, TOP + 10, 6, 1, INK)
      for (const side of [-1, 4]) box(front + x * 2 + side, TOP + 7, 1, 4, INK)
    }
    box(front + 7, TOP + 8, 2, 1, INK)
  }
  if (has('shades')) {
    onFace(0, 4, 8, 1, INK, true)
    for (const x of [1, 5]) box(front + x * 2, TOP + 10, 4, 1, INK)
    for (const x of [1, 5]) box(front + x * 2, TOP + 8, 1, 1, '#7d86a8')
  }
  if (has('earring') || has('earrings')) box(LEFT + 16, TOP + 11, 1, 2, GOLD)
  if (has('earrings')) box(LEFT - 1, TOP + 11, 1, 2, GOLD)
  if (has('bandana')) block(0, 1, 8, 1, '#c23b3b')
  if (has('cap')) {
    block(0, -1, 8, 2, '#3f7fd1')
    box(LEFT - 1, TOP + 2, 18, 2, '#2c5c9c')
    block(3, -1, 2, 1, white, true)
  }
  if (has('headphones')) {
    block(0, -1, 8, 1, '#e9e9ee')
    for (const x of [-1, 8]) {
      block(x, 0, 1, 3, '#e9e9ee')
      block(x, 3, 1, 3, '#d8495b')
    }
  }
  if (has('crown')) {
    box(LEFT - 1, TOP, 18, 3, GOLD)
    for (const x of [-1, 3, 7, 11, 15]) box(LEFT + x, TOP - 2, 2, 2, GOLD)
    for (const x of [1, 7, 13]) box(LEFT + x, TOP + 1, 2, 1, '#d8495b')
  }
  return cells
}
