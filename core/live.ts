import type { Member } from '../types'
import type { Moment } from './lib/moments'
import type { Event } from './lib/threads'

type Job = () => Promise<void>

export const live = {
  board: '',
  size: -1,
  lines: 0,
  keyLines: new Map<string, number>(),
  told: new Map<string, string>(),
  advised: new Set<string>(),
  waits: new Map<string, Event>(),
  changes: [] as Event[],
  handovers: new Map<string, string>(),
  briefs: [] as Event[],
  people: '',
  members: [] as Member[],
  left: new Set<string>(),
  moments: [] as Moment[],
  kept: new Map<string, string>(),
  steps: new Map<string, number>(),
  asked: new Set<string>(),
  draft: '',
  searched: '',
  outbox: [] as Job[],
  beat: { at: 0, names: '' },
  drawn: '',
  isWorking: false,
}
