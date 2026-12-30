import { createHash } from 'node:crypto'

export const BOARD_ID = /^[0-9a-f-]{36}$/

export function mapOpenCodeSession(id) {
  if (!id) return ''
  if (BOARD_ID.test(id)) return id
  const hex = createHash('sha256')
    .update(`dystopian-team/opencode-session/${id}`)
    .digest('hex')
    .slice(0, 32)
    .split('')
  hex[12] = '5'
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3f) | 0x80).toString(16)
  const value = hex.join('')
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20, 32)}`
}
