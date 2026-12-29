import { EXTRAS } from './extras.mjs'
import { HAIRS, SIDE, SKINS, canvas, hexMix, outlined, seedOf } from './pixels.mjs'

const LINE = '#1a1326'
const GOLD = '#f3c94b'
const GOLD_DARK = '#b9822a'
const STEEL = '#aab6c8'
const STEEL_LIGHT = '#eef3fa'
const STEEL_DARK = '#66738c'

const HAIR = {
  spiky: [
    '........................',
    '.......l....d...........',
    '...l..ml...mm....d......',
    '...ml.mml.mmm...mm......',
    '....mlmmmlmmmm.mmm..d...',
    '..l.mmllmmmmmmmmmmmmd...',
    '..mmmmlllmmmmmmmmmmd....',
    '...mmmmllmmmmmmmmmmdd...',
    '..mmmmmmmmmmmmmmmmmmmdd.',
    '...dmmmmmmdmmmmdmmmmmd..',
    '....dmm.dmd.dmd..dmmd...',
    '....dmm..d...d....mmd...',
    '.....dm...........md....',
    '.....d.............d....',
  ],
  swept: [
    '........................',
    '........................',
    '..........mmmmmm........',
    '.......mmmmllllmmm......',
    '......mmlllllmmmmmmm....',
    '.....mmllmmmmmmmmmmmm...',
    '.....mlmmmmmmmmmmmmmd...',
    '.....mmmmmmmmmmmmmmmdd..',
    '.....mmmmmmmmmdddmmmdd..',
    '.....mmmmmmmdd...dmmdd..',
    '.....mmmmdd.......mmd...',
    '.....mmd..........mmd...',
    '.....md............md...',
  ],
  full: [
    '........................',
    '........................',
    '........mmmmmmmm........',
    '......mmmllllmmmmm......',
    '.....mmllllmmmmmmmm.....',
    '....mmllmmmmmmmmmmmm....',
    '....mmlmmmmmmmmmmmmm....',
    '....mmmmmmmmmmmmmmmd....',
    '....mmmmmmmmmmmmmmmd....',
    '....mmmmddmmmmddmmmd....',
    '....mmm...dmmd..mmmd....',
    '....mmd....dd....mmd....',
    '....mmd..........mmd....',
    '....mmd..........mmd....',
    '....mmd..........mmd....',
    '....mmd..........mmd....',
  ],
  cloud: [
    '........................',
    '......mmm.mmmm.mm.......',
    '....mmmllmmllmmmmmm.....',
    '...mmllmmmllmmmmmmmm....',
    '...mlmmmmmmmmmlmmmmmd...',
    '..mmmmmmlmmmmmmmmmmmdd..',
    '..mlmmmmmmmmmmmmlmmmmd..',
    '..mmmmmmmmmmmmmmmmmmmd..',
    '..mmmmmmmmmmmmmmmmmmdd..',
    '...mmmmddmmddmmdmmmmd...',
    '...mmm............mmd...',
    '...mmd............mdd...',
    '....md............md....',
  ],
  cropped: [
    '........................',
    '........................',
    '........................',
    '........................',
    '.......mmmmmmmmmm.......',
    '......mmllllmmmmmm......',
    '......mllmmmmmmmmd......',
    '......mmmmmmmmmmmd......',
    '......mmmmmmmmmmdd......',
    '......md........dd......',
  ],
  bald: [],
}

const CUTS = {
  long: 'full',
  wavy: 'full',
  bob: 'full',
  ponytail: 'swept',
  bun: 'full',
  afro: 'cloud',
  braids: 'full',
  short: 'spiky',
  parted: 'swept',
  quiff: 'spiky',
  messy: 'spiky',
  curly: 'cloud',
  fringe: 'swept',
  buzz: 'cropped',
  bald: 'bald',
}

const BEHIND = {
  long: (box, { m, d }) => {
    box(3, 8, 18, 15, d)
    box(4, 8, 2, 14, m)
  },
  wavy: (box, { m, d }) => {
    box(3, 8, 18, 12, d)
    for (const y of [11, 15, 19]) {
      box(2, y, 2, 2, m)
      box(20, y, 2, 2, d)
    }
  },
  bob: (box, { d }) => box(4, 8, 16, 11, d),
  ponytail: (box, { m, d }) => {
    box(19, 5, 3, 3, m)
    box(20, 7, 3, 9, m)
    box(21, 12, 2, 7, d)
  },
  bun: (box, { m, l }) => {
    box(9, 0, 6, 3, m)
    box(10, 0, 2, 1, l)
  },
  braids: (box, { m, d }) => {
    for (const x of [2, 19])
      for (const y of [12, 15, 18]) {
        box(x, y, 3, 2, m)
        box(x + 1, y + 2, 2, 1, d)
      }
  },
}

const robe = (main, trim) => box => {
  box(4, 20, 16, 4, main)
  box(3, 21, 18, 3, main)
  box(8, 19, 2, 2, trim)
  box(14, 19, 2, 2, trim)
  box(10, 20, 4, 1, trim)
  box(11, 21, 2, 3, trim)
}

const plate = (main, light, dark) => box => {
  box(6, 20, 12, 4, main)
  box(11, 20, 1, 4, light)
  box(12, 20, 1, 4, dark)
  for (const x of [2, 16]) {
    box(x, 19, 6, 4, main)
    box(x + 1, 19, 4, 1, light)
    box(x, 22, 6, 1, dark)
  }
  box(8, 19, 8, 1, GOLD)
}

const hood = (main, dark, trim) => box => {
  box(9, 2, 6, 1, main)
  box(7, 3, 10, 2, main)
  box(5, 5, 14, 4, main)
  for (const x of [4, 17]) box(x, 7, 3, 12, main)
  box(18, 8, 2, 11, dark)
  box(7, 8, 10, 1, trim)
  for (const x of [6, 17]) box(x, 9, 1, 9, trim)
}

const CLASSES = {
  hero: {
    body: box => {
      plate('#4668b8', '#86a6ee', '#2c4380')(box)
      box(4, 23, 16, 1, '#c23b3b')
    },
  },
  knight: {
    body: plate(STEEL, STEEL_LIGHT, STEEL_DARK),
    hat: box => {
      box(12, 0, 5, 3, '#d8434f')
      box(16, 1, 4, 3, '#a92d3e')
      box(8, 3, 8, 1, STEEL_LIGHT)
      box(6, 4, 12, 4, STEEL)
      box(7, 4, 5, 2, STEEL_LIGHT)
      box(5, 7, 14, 2, STEEL_DARK)
      box(6, 7, 12, 1, GOLD)
      for (const x of [5, 17]) box(x, 9, 2, 7, STEEL)
      box(18, 9, 1, 7, STEEL_DARK)
    },
  },
  mage: {
    body: robe('#3a3f8f', '#e0a458'),
    hat: box => {
      box(15, 0, 4, 2, '#5359b8')
      box(10, 1, 7, 2, '#4a50ad')
      box(8, 3, 9, 2, '#4a50ad')
      box(6, 5, 12, 2, '#3a3f8f')
      box(9, 2, 2, 4, '#7a82e0')
      box(6, 6, 12, 1, GOLD)
      box(2, 7, 20, 2, '#4a50ad')
      box(3, 7, 10, 1, '#7a82e0')
    },
  },
  healer: {
    body: robe('#f0ece2', '#d8495b'),
    hat: hood('#f7f4ec', '#cfc7b8', '#d8495b'),
  },
  ranger: {
    body: box => {
      robe('#3f7a4a', '#8a5a34')(box)
      box(5, 20, 2, 4, '#8a5a34')
      box(7, 22, 2, 2, '#8a5a34')
    },
    hat: box => {
      box(17, 0, 3, 3, '#f0ece2')
      box(16, 2, 2, 4, '#d8434f')
      box(9, 3, 7, 1, '#5c9c62')
      box(7, 4, 10, 3, '#4a8a54')
      box(8, 4, 4, 1, '#7fbf80')
      box(3, 7, 18, 2, '#3f7a4a')
      box(7, 6, 10, 1, '#8a5a34')
    },
  },
  monk: {
    body: (box, { skin }) => {
      box(3, 20, 18, 4, '#d97a34')
      box(9, 19, 6, 3, skin[0])
      box(10, 22, 4, 1, skin[1])
      box(5, 20, 3, 4, '#f0a45a')
    },
    hat: box => {
      box(6, 8, 12, 2, '#d8434f')
      box(7, 8, 7, 1, '#f27a80')
      box(18, 9, 4, 2, '#a92d3e')
      box(20, 11, 2, 4, '#a92d3e')
    },
  },
  dragoon: {
    body: plate('#6b4fa8', '#a58be0', '#432f73'),
    hat: box => {
      for (const [x, y] of [
        [2, 1],
        [20, 1],
      ])
        box(x, y, 2, 4, '#f0ece2')
      box(3, 4, 3, 3, '#cfc7b8')
      box(18, 4, 3, 3, '#cfc7b8')
      box(11, 1, 2, 3, '#a58be0')
      box(8, 3, 8, 2, '#6b4fa8')
      box(6, 5, 12, 3, '#6b4fa8')
      box(8, 4, 3, 2, '#a58be0')
      box(5, 8, 5, 2, '#432f73')
      box(14, 8, 5, 2, '#432f73')
      box(10, 8, 4, 1, GOLD)
      for (const x of [5, 17]) box(x, 10, 2, 6, '#6b4fa8')
    },
  },
  sage: {
    body: robe('#2f7f86', GOLD),
    hat: box => {
      box(6, 8, 12, 1, GOLD)
      box(11, 7, 2, 3, '#5df2ff')
      box(11, 9, 2, 1, '#2f8fb0')
    },
  },
  ruler: { body: robe('#8c2440', GOLD), hat: EXTRAS.crown },
}

const TITLES = Object.keys(CLASSES).filter(one => one !== 'ruler')

const BEARDS = {
  full: (box, { m, d }) => {
    box(7, 15, 10, 3, m)
    box(8, 18, 8, 2, m)
    box(10, 20, 4, 1, d)
  },
  stubble: (box, _, skin) => box(8, 16, 8, 2, skin[1]),
  moustache: (box, { d }) => box(9, 15, 6, 1, d),
  goatee: (box, { m }) => box(10, 17, 4, 2, m),
}

export function drawFantasy(look) {
  const { gender, skin: tone, hair, hairColor, beard, clothes, mouth = 'smile' } = look
  const { eyes = '#3a2a1e', brows, extras = [], color, isGlancing } = look
  const { cells, box } = canvas()
  const seed = seedOf(look)
  const skin = SKINS[tone]
  const [low, high] = HAIRS[hairColor]
  const shades = {
    d: low,
    m: hexMix(low, high, 0.65),
    l: hexMix(high, '#ffffff', 0.35),
  }
  const has = one => extras.includes(one)
  const { body, hat } = CLASSES[clothes === 'suit' ? 'ruler' : TITLES[seed % TITLES.length]]
  const isElf = seed % 3 === 0

  BEHIND[hair]?.(box, shades)
  box(10, 17, 4, 3, skin[1])
  body(box, { skin })
  box(7, 7, 10, 10, skin[0])
  box(8, 17, 8, 1, skin[0])
  box(16, 12, 1, 5, skin[1])
  box(6, 12, 1, 3, skin[0])
  box(17, 12, 1, 3, skin[1])
  if (isElf) {
    box(4, 11, 2, 2, skin[0])
    box(3, 10, 1, 2, skin[0])
    box(18, 11, 2, 2, skin[1])
    box(20, 10, 1, 2, skin[1])
  }

  const iris = hexMix(eyes, '#6fb6ff', 0.25)
  for (const x of [8, 14]) {
    box(x, 11, 2, 1, LINE)
    box(x, 12, 2, 3, '#ffffff')
    const at = isGlancing ? x : x + 1
    box(at, 12, 1, 1, LINE)
    box(at, 13, 1, 2, iris)
  }
  if (gender === 'female') {
    box(7, 11, 1, 2, LINE)
    box(16, 11, 1, 2, LINE)
  }
  if (brows === 'stern') {
    box(10, 11, 1, 1, LINE)
    box(13, 11, 1, 1, LINE)
  }
  const blush = hexMix(skin[0], '#e8606a', 0.35)
  box(7, 15, 2, 1, blush)
  box(15, 15, 2, 1, blush)
  if (has('wrinkles')) for (const x of [7, 15]) box(x, 15, 2, 1, skin[1])
  if (has('freckles')) for (const x of [7, 9, 14, 16]) box(x, 15, 1, 1, skin[1])
  BEARDS[beard]?.(box, shades, skin)
  const lip = gender === 'female' ? '#b5424f' : hexMix(skin[1], '#3f1f18', 0.7)
  box(11, 16, 2, 1, lip)
  if (mouth === 'grin') box(10, 16, 4, 1, '#ffffff')
  if (mouth === 'smirk') box(13, 15, 1, 1, lip)
  if (mouth === 'flat') box(10, 16, 4, 1, lip)

  HAIR[CUTS[hair]].forEach((row, y) =>
    [...row].forEach((shade, x) => shade !== '.' && box(x, y, 1, 1, shades[shade])),
  )
  if (has('glasses')) {
    for (const x of [7, 13]) {
      box(x, 11, 4, 1, GOLD_DARK)
      box(x, 15, 4, 1, GOLD_DARK)
      box(x, 11, 1, 5, GOLD_DARK)
      box(x + 3, 11, 1, 5, GOLD_DARK)
    }
    box(11, 12, 2, 1, GOLD_DARK)
  }
  if (has('shades')) {
    box(13, 11, 4, 4, LINE)
    box(7, 10, 10, 1, LINE)
  }
  if (has('earring') || has('earrings')) box(17, 15, 1, 2, GOLD)
  if (has('earrings')) box(6, 15, 1, 2, GOLD)
  if (has('crown'))
    EXTRAS.crown((x, y, width, height, shade) => box(x, y + 2, width, height, shade))
  else hat?.(box, { skin })

  const deep = hexMix(color, '#0b1038', 0.6)
  return outlined(cells, LINE, (x, y) =>
    hexMix(color, deep, Math.floor(((y + ((x + y) % 2)) / SIDE) * 6) / 6),
  )
}
