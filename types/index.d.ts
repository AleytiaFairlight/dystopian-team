export type Picture = { path: string; width: number; height: number; alt: string }

export type File = { name: string; size: number; path: string; isText?: boolean }

export type Version = { text: string; by: string; at: string; title?: string }

export type Edited = { by: string; at: string; line: number; key?: string; version: number }

export type Pin = { post: number; by: string; at: string; final?: string; replacedBy?: number }

export type Question = { blocks: string; options: string[] }

export type Message = {
  key?: string
  line?: number
  at: string
  from: string
  text: string
  where?: string
  ms?: number
  images?: Picture[]
  reactions?: Record<string, string[]>
  everyone?: boolean
  question?: Question
  withdrawn?: boolean
  files?: File[]
  edited?: Edited
  versions?: Version[]
}

export type Thread = Message & {
  id: number
  section: string
  title: string
  solvedBy?: string
  pins?: Pin[]
  replies: Message[]
}

export type Meme = {
  id: string
  name: string
  lines: number
  example: string[]
  captions?: string[]
}

export type Writing = {
  section?: string
  parent?: string
  isNew?: boolean
  stage?: 'write' | 'place' | 'name' | 'meme' | 'caption'
  meme?: Meme
  found?: Meme[]
  id?: number
  title?: string
  last?: string
  start?: string
  isQuote?: boolean
  draft?: string
  round?: number
  isFilling?: boolean
}

export type Portrait = {
  path: string
  rows: { text: string; color: string; back: string }[][]
  info?: [string, string][]
  left?: string
  nickname?: string
  role?: string
}

export type Category = { name: string; about?: string; parent?: string }

export type Held = { line: number; text: string; typed: string }

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Minding = { since: string; nudged?: string; held?: string }

export type Worker = {
  brief?: string
  type?: string
  model?: string
  runsOn?: string
  effort?: Effort
  address?: string
  cwd?: string
  isDone?: boolean
  isRevived?: boolean
  tokens?: number
  startedAt?: number
  lastAt?: number
  keepsMs?: number
  askedAt?: number
  replacedBy?: string
  report?: string
  owesReport?: boolean
}

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max' | number

export type Wakes = { line: number; at: number[] }

export type Member = { name: string; role?: string; insert?: string }

export type Tagging = { members: Member[]; index: number }

export type Command = (given: {
  run: () => unknown
  board: string
  from: string | undefined
  args: string[]
  values: Record<string, unknown>
}) => unknown

export type TeamCommand = (given: {
  run: () => unknown
  args: string[]
  input: () => unknown
}) => unknown

export type Port = {
  id: string
  name: string
  canWake: boolean
  hasLimits: boolean
  longestWait: number
  models: string[]
  words: { ask: string; start: string }
  modelHelp: string
  coordinator?: string
  efforts: string[]
  promotesTo: string
  agentCache: { id: string; label: string }[]
  cacheNote: string
  sessionIn: (env: Record<string, string | undefined>) => string
  titleOf?: (session: string) => string | undefined
  continues?: (before: string, now: string) => boolean
  commands: Record<string, Command>
  teamCommands: Record<string, TeamCommand>
}

declare module 'claude-code' {
  interface PluginState {
    'dystopian-team': {
      threads: Shaped<Thread[]>
      section: string | null
      isWhole: boolean
      categories: Shaped<Category[]>
      order: string
      writing: Shaped<Writing | null>
      roles: Shaped<Record<string, string>>
      tagging: Shaped<Tagging | null>
      faces: Shaped<Record<string, Portrait>>
      online: Shaped<string[]>
      query: string
      picking: string | null
      sent: number
      workers: Shaped<Record<string, Worker>>
      wakes: Shaped<Record<string, Wakes>>
      cache: string
      opened: number | null
      read: Shaped<Record<string, number>>
      users: Shaped<Record<string, string>>
      typed: Shaped<string[]>
      shouts: Shaped<Message[]>
      isShoutOpen: boolean
      shouting: Shaped<{ draft: string; round: number; isFilling: boolean } | null>
      minding: Shaped<Record<string, Minding>>
      webKey: string
      limits: Shaped<Limit[]>
      held: Shaped<Held[]>
    }
  }
}
