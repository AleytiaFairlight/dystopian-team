import { createHash } from 'node:crypto'

const BOARD_ID = /^[0-9a-f-]{36}$/
const GROUPS = [
  [0, 8],
  [8, 12],
  [12, 16],
  [16, 20],
  [20, 32],
]

export const boardIdFor = (port, session) => {
  if (!session) return ''
  if (BOARD_ID.test(session)) return session
  const hex = createHash('sha256').update(`dystopian-team/${port}-session/${session}`).digest('hex')
  const digits = `${hex.slice(0, 12)}5${hex.slice(13, 16)}8${hex.slice(16, 31)}`
  return GROUPS.map(([from, to]) => digits.slice(from, to)).join('-')
}
