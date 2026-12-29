import { expect, test } from 'claude-code/testing'

import { withNicknames, withRealNames } from '../scripts/nicknames.mjs'

const nicknames = { livia: 'Speedy', trajan: 'Speedy Two', user: 'Zed' }
const members = ['Livia', 'Trajan', 'Bo']

test('shows nicknames in tags, and leaves everything else alone', () => {
  expect(withNicknames('@Livia, @trajan and @User: Livia', nicknames)).toBe(
    '@Speedy, @Speedy Two and @Zed: Livia',
  )
  expect(withNicknames('@Livian me@livia.example `@Livia`', nicknames)).toBe(
    '@Livian me@livia.example `@Livia`',
  )
})

test('a tag with a nickname reaches the real agent', () => {
  expect(withRealNames('@speedy two and @Speedy, look', nicknames, members)).toBe(
    '@Trajan and @Livia, look',
  )
  expect(withRealNames('@Speedy `@Speedy`', nicknames, [...members, 'Speedy'])).toBe(
    '@Speedy `@Speedy`',
  )
})
