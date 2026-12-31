import type { EngineInterface, RenderInput } from 'claude-code'

import type { Category, Limit, Portrait, Thread } from '../../types'
import { withNicknames } from '../../scripts/nicknames.mjs'
import { PERSON, nicknamesIn } from '../lib/names'
import {
  readCategories,
  readFaces,
  readLimits,
  readOnline,
  readPicking,
  readRoles,
  readThreads,
} from '../state'

export type PaneInput = RenderInput<'Pane'>

export type View = {
  threads: Thread[]
  categories: Category[]
  roles: Record<string, string>
  faces: Record<string, Portrait>
  online: Set<string>
  limits: Limit[]
  picking: string | null
  isKitty: boolean
  isBackground: boolean
}

export async function readView($: EngineInterface): Promise<View> {
  const isBackground = (await $.env.get('CLAUDE_CODE_SESSION_KIND')) === 'bg'
  const isInTmux = !!(await $.env.get('TMUX'))
  const isKitty = !isBackground && !isInTmux && (await $.env.get('TERM')) === 'xterm-kitty'
  return {
    threads: await readThreads($),
    categories: await readCategories($),
    roles: await readRoles($),
    faces: await readFaces($),
    online: new Set((await readOnline($)).map(name => name.toLowerCase())),
    limits: await readLimits($),
    picking: await readPicking($),
    isKitty,
    isBackground,
  }
}

export const roleOf = ({ roles, faces }: View, name: string) =>
  faces[name.toLowerCase()]?.role ?? roles[name.toLowerCase()]

const nicknameIn = ({ faces }: View, name: string) => faces[name.toLowerCase()]?.nickname

export const nameOf = (view: View, name: string) =>
  nicknameIn(view, name) ?? (name === PERSON ? 'You' : name)

export const voiced = ({ faces }: View, text: string) => withNicknames(text, nicknamesIn(faces))

export function fullName(view: View, name: string): string {
  if (name === PERSON) return nameOf(view, name)
  const role = roleOf(view, name)
  return role ? `${nameOf(view, name)} (${role})` : nameOf(view, name)
}

export const cardWidth = (e: PaneInput, widest: number) =>
  Math.min(widest, Math.max(20, e.props.bodyColumns - 12))
