import { EXTRAS } from './extras.mjs'
import { HAIRS, SIDE, SKINS, canvas, hexMix, repainted, seedOf, without } from './pixels.mjs'

const BONE = ['#ece5d0', '#b9ae92']
const ROT = ['#8fb573', '#5f8450']
const PALE = ['#e6e2ee', '#b3a9c6']
const PIT = '#15101c'
const BLOOD = '#c2263a'

const pupils = (box, by, color) => {
  for (const x of [8, 14]) box(x + 1 - by, 10, 1, 2, color)
}

const KINDS = [
  {
    skin: BONE,
    paint: (box, by, { clothes }) => {
      for (const x of [7, 13]) {
        box(x, 9, 4, 4, PIT)
        box(x + 2 - by, 10, 1, 2, '#ff6a3d')
      }
      box(11, 13, 2, 2, PIT)
      if (by) box(8, 16, 8, 3, PIT)
      box(8, 16 + by * 2, 8, 2, BONE[0])
      for (const x of [8, 10, 12, 14]) box(x, 16 + by * 2, 1, 2, PIT)
      box(6, 14, 1, 2, PIT)
      box(17, 14, 1, 2, PIT)
      if (clothes === 'suit') return
      box(6, 20, 12, 4, PIT)
      for (const y of [20, 22]) box(7, y, 10, 1, BONE[0])
      box(11, 20, 2, 4, BONE[1])
    },
  },
  {
    skin: ROT,
    paint: (box, by) => {
      for (const x of [8, 14]) box(x, 10, 2, 2, '#f1ecb4')
      pupils(box, by, PIT)
      box(7, 12, 4, 1, ROT[1])
      box(14, 12, 3, 1, ROT[1])
      box(9, 15, 6, 2, PIT)
      box(10, 15, 1, 1, BONE[0])
      box(13, 16, 1, 1, BONE[0])
      box(15, 6, 1, 3, BLOOD)
      for (const y of [6, 8]) box(14, y, 3, 1, BLOOD)
      box(7, 14, 1, 2, BLOOD)
      box(4, 21, 3, 1, ROT[0])
      box(16, 22, 3, 2, ROT[1])
    },
  },
  {
    skin: PALE,
    paint: (box, by) => {
      pupils(box, by, BLOOD)
      box(9, 15, 6, 1, '#7c1f35')
      for (const x of [9, 14]) box(x, 16, 1, 2, '#ffffff')
      box(14, 18, 1, 1, BLOOD)
      for (const [x, y, height] of [
        [2, 17, 7],
        [3, 18, 6],
        [4, 19, 5],
      ]) {
        box(x, y, 1, height, x === 4 ? BLOOD : PIT)
        box(23 - x, y, 1, height, x === 4 ? BLOOD : PIT)
      }
      box(11, 21, 2, 2, BLOOD)
    },
  },
  {
    isGhost: true,
    skin: PALE,
    paint: (box, by) => {
      for (const x of [8, 14]) {
        box(x, 9, 2, 4, PIT)
        box(x + 1 - by, 10, 1, 1, '#ffffff')
      }
      box(11, 15, 2, 3, PIT)
    },
  },
]

export function drawUndead(look, drawClassic) {
  const { skin: tone, hairColor, extras = [], color, isGlancing } = look
  const kind = KINDS[seedOf(look) % KINDS.length]
  const [skin, shade] = SKINS[tone]
  const base = without(drawClassic({ ...look, extras: [], mouth: 'flat' }), color)
  const painted = repainted(base, { [skin]: kind.skin[0], [shade]: kind.skin[1] })
  const { cells, box } = canvas(
    kind.isGhost ? painted.map(cell => cell && hexMix(cell, '#a9e8ff', 0.6)) : painted,
  )
  kind.paint(box, isGlancing ? 1 : 0, look)
  for (const one of extras) if (!['freckles', 'wrinkles'].includes(one)) EXTRAS[one](box)

  const night = hexMix(color, '#0c0a18', 0.72)
  if (kind.isGhost)
    for (const [x, height] of [
      [3, 2],
      [7, 1],
      [11, 2],
      [15, 1],
      [19, 2],
    ])
      box(x, SIDE - height, 2, height, night)

  return cells.map((cell, index) => {
    if (cell) return cell
    const [x, y] = [index % SIDE, Math.floor(index / SIDE)]
    const isMoon = (x - 19) ** 2 + (y - 4) ** 2 < 11
    return isMoon ? '#d9d3a8' : hexMix(night, color, (y / SIDE) * 0.35)
  })
}
