import type { Message, Thread } from '../types'

export type Seen = {
  first?: string
  count: number
  notes: number
  edits: number
  rounds: number
  brief: string
  shown: number[]
  just: number[]
  read: Record<string, number>
}
export type Found = { thread: Thread; post: Message; number: number; line: number; isEdit: boolean }
export type Short = { thread: Thread; count: number; names: string[] }
export type News = {
  full: Found[]
  short: Short[]
  loud: Message[]
  count: number
  fresh: number[]
  lines: number[]
  read: Record<string, number>
  edits: number
}

export const SHOWN: number
export const SHOWN_IF_TAGGED: number
export function withoutCode(text: string): string
export function isNamed(text: string, name: string): boolean
export function isSpokenTo(text: string, name: string): boolean
export function recordFrom(text: string, first: string): Seen
export function newsFor(given: {
  name: string
  threads: Thread[]
  shouts?: Message[]
  record: Seen
  size: number
  now?: number
  isMain?: boolean
  isPerson?: (post: {
    from: string
    key?: string | undefined
    line?: number | undefined
  }) => boolean
  follows?: number[]
  since?: number
}): News
export function seenAfter(record: Seen, news: News, size: number): Seen
export function notedAfter(record: Seen, news: News, size: number): Seen
export function readAfter(record: Seen, thread: Thread, from: number, to: number): Seen
export function shortLine(short: Short, name: string): string
