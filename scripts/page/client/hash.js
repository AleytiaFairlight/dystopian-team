const primes = count => {
  const found = []
  for (let one = 2; found.length < count; one++)
    if (found.every(prime => one % prime)) found.push(one)
  return found
}

const fraction = value => ((value - Math.floor(value)) * 2 ** 32) | 0
const HASH_START = primes(8).map(one => fraction(Math.sqrt(one)))
const HASH_STEPS = primes(64).map(one => fraction(Math.cbrt(one)))
const spin = (value, by) => (value >>> by) | (value << (32 - by))

const plainHash = bytes => {
  const size = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(size)
  const view = new DataView(padded.buffer)
  padded.set(bytes)
  padded[bytes.length] = 128
  view.setUint32(size - 8, Math.floor(bytes.length / 2 ** 29))
  view.setUint32(size - 4, bytes.length << 3)
  const state = [...HASH_START]

  for (let start = 0; start < size; start += 64) {
    const words = Array.from({ length: 16 }, (_, index) => view.getInt32(start + index * 4))
    for (let index = 16; index < 64; index++) {
      const [near, far] = [words[index - 15], words[index - 2]]
      const one = spin(near, 7) ^ spin(near, 18) ^ (near >>> 3)
      const two = spin(far, 17) ^ spin(far, 19) ^ (far >>> 10)
      words.push((words[index - 16] + one + words[index - 7] + two) | 0)
    }

    let [a, b, c, d, e, f, g, h] = state
    words.forEach((word, index) => {
      const first = spin(e, 6) ^ spin(e, 11) ^ spin(e, 25)
      const given = (h + first + ((e & f) ^ (~e & g)) + HASH_STEPS[index] + word) | 0
      const second = spin(a, 2) ^ spin(a, 13) ^ spin(a, 22)
      const taken = (second + ((a & b) ^ (a & c) ^ (b & c))) | 0
      ;[a, b, c, d, e, f, g, h] = [(given + taken) | 0, a, b, c, (d + given) | 0, e, f, g]
    })
    ;[a, b, c, d, e, f, g, h].forEach((one, index) => (state[index] = (state[index] + one) | 0))
  }

  const hash = new DataView(new ArrayBuffer(32))
  state.forEach((one, index) => hash.setInt32(index * 4, one))
  return hash.buffer
}

const hashOf = async bytes =>
  crypto.subtle ? crypto.subtle.digest('SHA-256', bytes) : plainHash(bytes)

const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte, index) => (index === 6 ? (byte & 15) | 64 : index === 8 ? (byte & 63) | 128 : byte))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
    .replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
