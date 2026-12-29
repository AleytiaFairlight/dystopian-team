import { INK } from './pixels.mjs'

export const EXTRAS = {
  glasses: box => {
    for (const x of [7, 13]) {
      box(x, 9, 4, 1, INK)
      box(x, 12, 4, 1, INK)
      box(x, 9, 1, 4, INK)
      box(x + 3, 9, 1, 4, INK)
    }
    box(11, 10, 2, 1, INK)
    box(5, 10, 2, 1, INK)
    box(17, 10, 2, 1, INK)
  },
  shades: box => {
    box(6, 9, 12, 1, INK)
    box(7, 10, 4, 3, INK)
    box(13, 10, 4, 3, INK)
    box(8, 10, 1, 1, '#7d86a8')
    box(14, 10, 1, 1, '#7d86a8')
  },
  headphones: box => {
    box(5, 1, 14, 2, '#e9e9ee')
    box(4, 2, 2, 7, '#e9e9ee')
    box(18, 2, 2, 7, '#e9e9ee')
    box(3, 8, 3, 6, '#d8495b')
    box(18, 8, 3, 6, '#d8495b')
  },
  earrings: box => {
    box(5, 13, 1, 2, '#f3c94b')
    box(18, 13, 1, 2, '#f3c94b')
  },
  earring: box => box(18, 13, 1, 2, '#f3c94b'),
  bandana: box => {
    box(5, 5, 14, 3, '#c23b3b')
    for (const x of [7, 11, 15]) box(x, 6, 1, 1, '#ffffff')
    box(19, 6, 3, 2, '#c23b3b')
    box(20, 8, 2, 2, '#992c2c')
  },
  cap: box => {
    box(6, 2, 12, 2, '#3f7fd1')
    box(5, 4, 14, 3, '#3f7fd1')
    box(5, 7, 16, 1, '#2c5c9c')
    box(11, 3, 3, 3, '#ffffff')
  },
  crown: box => {
    box(6, 2, 12, 3, '#f3c94b')
    for (const x of [6, 11, 16]) box(x, 0, 2, 2, '#f3c94b')
    for (const x of [8, 11, 14]) box(x, 3, 2, 1, '#d8495b')
  },
  wrinkles: (box, skin) => {
    box(8, 13, 2, 1, skin[1])
    box(14, 13, 2, 1, skin[1])
    box(8, 15, 1, 2, skin[1])
    box(15, 15, 1, 2, skin[1])
  },
  freckles: (box, skin) => {
    for (const [x, y] of [
      [8, 13],
      [10, 14],
      [14, 14],
      [16, 13],
    ])
      box(x, y, 1, 1, skin[1])
  },
}
