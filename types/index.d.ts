export type {
  Category,
  Edited,
  File,
  Meme,
  Message,
  Picture,
  Pin,
  Question,
  Thread,
  Version,
} from '../ports/claude/types'

export type Port = {
  id: string
  name: string
  canWake: boolean
  hasLimits: boolean
  longestWait: number
  models: string[]
  efforts: string[]
  promotesTo: string
  agentCache: { id: string; label: string }[]
  cacheNote: string
  sessionIn: (env: Record<string, string | undefined>) => string
  titleOf?: (session: string) => string | undefined
  continues?: (before: string, now: string) => boolean
  commands: Record<
    string,
    (given: {
      run: () => unknown
      board: string
      from: string | undefined
      args: string[]
      values: Record<string, unknown>
    }) => unknown
  >
}
