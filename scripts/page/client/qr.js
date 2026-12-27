const QR_SIZES = [
  [19, 7, 1],
  [34, 10, 1],
  [55, 15, 1],
  [80, 20, 1],
  [108, 26, 1],
  [136, 18, 2],
  [156, 20, 2],
  [194, 24, 2],
  [232, 30, 2],
]
const QR_MARKS = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
]

const timesIn = (one, two) => {
  let product = 0
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ (product >> 7 ? 0x11d : 0)
    if ((two >> bit) & 1) product ^= one
  }
  return product
}

const checksFor = (data, length) => {
  let factors = [1]
  let root = 1
  for (let index = 0; index < length; index++) {
    const next = [...factors, 0]
    factors.forEach((one, place) => (next[place + 1] ^= timesIn(one, root)))
    factors = next
    root = timesIn(root, 2)
  }

  const rest = [...data, ...Array(length).fill(0)]
  for (let index = 0; index < data.length; index++) {
    const lead = rest[index]
    factors.forEach((one, place) => (rest[index + place] ^= timesIn(one, lead)))
  }
  return rest.slice(data.length)
}

const remainder = (value, by, bits) => {
  let rest = value << bits
  for (let top = 31 - Math.clz32(rest); rest && top >= bits; top = 31 - Math.clz32(rest))
    rest ^= by << (top - bits)
  return (value << bits) | rest
}

const wordsFor = (bytes, [room, checks, blocks]) => {
  const bits = [4, bytes.length, ...bytes]
    .map((one, index) => one.toString(2).padStart(index ? 8 : 4, '0'))
    .join('')
  const padded = `${bits}0000`
  const data = padded.match(/.{8}/g).map(one => parseInt(one, 2))
  for (let index = 0; data.length < room; index++) data.push(index % 2 ? 17 : 236)
  const size = room / blocks
  const parts = Array.from({ length: blocks }, (_, index) =>
    data.slice(index * size, (index + 1) * size),
  )
  const mix = all => all[0].flatMap((_, index) => all.map(one => one[index]))
  return [...mix(parts), ...mix(parts.map(one => checksFor(one, checks)))]
}

const gridFor = (words, version) => {
  const side = version * 4 + 17
  const grid = Array.from({ length: side }, () => Array(side).fill(null))
  const set = (row, column, isDark) => {
    if (row >= 0 && column >= 0 && row < side && column < side) grid[row][column] = !!isDark
  }

  for (const [top, left] of [
    [0, 0],
    [0, side - 7],
    [side - 7, 0],
  ])
    for (let row = -1; row < 8; row++)
      for (let column = -1; column < 8; column++) {
        const ring = Math.max(Math.abs(row - 3), Math.abs(column - 3))
        set(top + row, left + column, ring !== 2 && ring < 4)
      }

  const marks = QR_MARKS[version - 1]
  for (const row of marks)
    for (const column of marks) {
      if (grid[row][column] !== null) continue
      for (let down = -2; down < 3; down++)
        for (let across = -2; across < 3; across++)
          set(row + down, column + across, Math.max(Math.abs(down), Math.abs(across)) !== 1)
    }

  for (let index = 8; index < side - 8; index++) {
    set(6, index, index % 2 === 0)
    set(index, 6, index % 2 === 0)
  }

  const format = remainder(8, 0x537, 10) ^ 0x5412
  for (let index = 0; index < 15; index++) {
    const isDark = (format >> index) & 1
    set(index < 6 ? index : index < 8 ? index + 1 : side - 15 + index, 8, isDark)
    set(8, index < 8 ? side - 1 - index : index < 9 ? 7 : 14 - index, isDark)
  }
  set(side - 8, 8, true)

  if (version > 6) {
    const about = remainder(version, 0x1f25, 12)
    for (let index = 0; index < 18; index++) {
      const isDark = (about >> index) & 1
      const [long, short] = [Math.floor(index / 3), side - 11 + (index % 3)]
      set(long, short, isDark)
      set(short, long, isDark)
    }
  }

  const bits = words.flatMap(one => [...one.toString(2).padStart(8, '0')].map(Number))
  let isUp = true
  for (let right = side - 1; right > 0; right -= 2) {
    if (right === 6) right--
    for (let step = 0; step < side; step++) {
      const row = isUp ? side - 1 - step : step
      for (const column of [right, right - 1])
        if (grid[row][column] === null)
          grid[row][column] = !!((bits.shift() ?? 0) ^ ((row + column) % 2 === 0))
    }
    isUp = !isUp
  }
  return grid
}

const qrGrid = text => {
  const bytes = [...new TextEncoder().encode(text)]
  const at = QR_SIZES.findIndex(([room]) => bytes.length + 2 <= room)
  return at < 0 ? null : gridFor(wordsFor(bytes, QR_SIZES[at]), at + 1)
}

const qrOf = text => {
  const grid = qrGrid(text)
  if (!grid) return null
  const image = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  image.setAttribute('viewBox', `-4 -4 ${grid.length + 8} ${grid.length + 8}`)
  image.setAttribute('role', 'img')
  image.setAttribute('aria-label', 'QR code')
  path.setAttribute(
    'd',
    grid.flatMap((row, y) => row.map((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : ''))).join(''),
  )
  image.append(path)
  return image
}
