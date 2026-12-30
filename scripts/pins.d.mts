import type { Message, Pin, Thread } from '../types'

type Change = {
  type: string
  post?: number | undefined
  from: string
  at: string
  final?: string | undefined
  replaces?: number | undefined
}

export const MAX_PINS: number
export function pinsAfter(pins: Pin[] | undefined, change: Change): Pin[]
export function livePins(thread: Thread): Pin[]
export function pinnedFirst(thread: Thread, count: number): number[]
export function edited<T extends Message>(
  post: T,
  change: Message & { title?: string | undefined },
): T
