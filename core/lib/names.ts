import type { Portrait } from '../../types'
import { withoutCode } from '../../scripts/news.mjs'
import { withoutQuotes } from '../../scripts/quotes.mjs'

export { isNamed, withoutCode } from '../../scripts/news.mjs'

export const PANE = 'bulletin'
export const RUNS_SCRIPT = /bulletin\.mjs/
export const PERSON = 'User'
export const PLACE_FOR_USER = 'from the user'

const EVERYONE = /(?<![\w@/.])@everyone(?![\w-])/i

export const same = (one: string, two: string) => one.toLowerCase() === two.toLowerCase()

export const isForAll = (text: string) => EVERYONE.test(withoutCode(withoutQuotes(text)))

export const nicknamesIn = (faces: Record<string, Portrait>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(faces).flatMap(([name, { nickname }]) => (nickname ? [[name, nickname]] : [])),
  )
