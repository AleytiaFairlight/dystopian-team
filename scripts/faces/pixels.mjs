export const SIDE = 24
export const SKINS = [
  ['#f6d3b8', '#dca98a'],
  ['#e8b58f', '#c68f69'],
  ['#cf9468', '#a87148'],
  ['#a66a43', '#80492b'],
  ['#74452c', '#532d1b'],
  ['#f9dfd0', '#e3b7a2'],
]
export const HAIRS = {
  black: ['#1d1b22', '#3a3644'],
  brown: ['#4b2e20', '#6d4631'],
  chestnut: ['#7a4424', '#9d6038'],
  ginger: ['#b9501f', '#de7a3a'],
  blond: ['#cfa246', '#efcb75'],
  grey: ['#8b8f98', '#b9bdc6'],
  white: ['#d6d9df', '#f5f6f8'],
  blue: ['#2f5fc4', '#5b8df0'],
  pink: ['#c9487f', '#ef7fae'],
  green: ['#2f8a5b', '#58b985'],
}
export const INK = '#17151c'
export const canvas = (cells = Array.from({ length: SIDE * SIDE }, () => null)) => {
  const box = (x, y, width, height, color) => {
    for (let row = y; row < y + height; row++)
      for (let column = x; column < x + width; column++)
        if (row >= 0 && row < SIDE && column >= 0 && column < SIDE)
          cells[row * SIDE + column] = color
  }

  return { cells, box }
}

export const parse = color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16))
export const hexMix = (one, two, part) =>
  `#${parse(one)
    .map((value, index) =>
      Math.round(value + (parse(two)[index] - value) * part)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

export const seedOf = ({ skin, hair, hairColor, eyes, mouth, brows }) =>
  [...[skin, hair, hairColor, eyes, mouth, brows].join(' ')].reduce(
    (sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 16_777_619) >>> 0,
    2_166_136_261,
  ) >>> 7

export function outlined(cells, line, backdrop) {
  const at = (x, y) => (x < 0 || y < 0 || x >= SIDE || y >= SIDE ? null : cells[y * SIDE + x])
  return cells.map((cell, index) => {
    if (cell) return cell
    const [x, y] = [index % SIDE, Math.floor(index / SIDE)]
    const isEdge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(Boolean)
    return isEdge ? line : backdrop(x, y)
  })
}

export const repainted = (cells, colors) => cells.map(cell => colors[cell] ?? cell)

export const without = (cells, backdrop) => cells.map(cell => (cell === backdrop ? null : cell))
