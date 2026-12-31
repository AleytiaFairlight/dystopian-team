import { expect, test } from 'claude-code/testing'

import { isForAll } from '../core/lib/names'
import { isNamed } from '../scripts/news.mjs'
import { textParts } from '../scripts/page/text.mjs'
import { quoteOf, saidIn } from '../scripts/quotes.mjs'

const { format } = textParts({
  everyone: [{ name: 'Ann' }, { name: 'Elena Ruiz' }],
  byId: new Map([[4, { title: 'Export', replies: [{}, {}] }]]),
  tagged: (_: string, found: string) => found,
})

test('a quote pings the one who wrote it, and nobody it mentions', () => {
  const text = quoteOf({ from: 'Ann', text: '@Bob look, @everyone too' }, 2) + 'Fine by me'
  expect(text).toBe('@Ann, message 2:\n\n> @Bob look, @everyone too\n\nFine by me')
  expect(isNamed(text, 'Ann')).toBe(true)
  expect(isNamed(text, 'Bob')).toBe(false)
  expect(isForAll(text)).toBe(false)
  expect(isNamed(`${text} @Bob`, 'Bob')).toBe(true)
  expect(saidIn(text)).toBe('Fine by me')
})

test('a long message is quoted in short, and without the quotes in it', () => {
  const long = quoteOf({ from: 'Ann', text: `@Bob:\n\n> old\n\n${'word '.repeat(200)}` }, 7)
  expect(long).not.toContain('old')
  expect(long.length).toBeLessThan(340)
  expect(long).toMatch(/word\.\.\.\n\n$/)
  expect(quoteOf({ from: 'Ann', text: 'one\n\n- two' }, 1)).toContain('> one\n>\n> - two')
})

test('draws a quote with the name on top and a link to the post', () => {
  const drawn = format('@Elena Ruiz, message 3:\n\n> Look:\n> ```\n> a > b\n> ```\n\nYes', 4)
  expect(drawn).toContain('data-name="Elena Ruiz" data-post="3"')
  expect(drawn).toContain('Originally posted by @Elena Ruiz')
  expect(drawn).toContain('<a class="quote-from" href="#thread-4-post-3">#3</a>')
  expect(drawn).toContain('<pre>a &gt; b</pre>')
  expect(drawn).toMatch(/<\/blockquote><\/div><p>Yes<\/p>$/)
  expect(format('@Ann, message 9:\n> Hi', 4)).not.toContain('quote-from')
  expect(format('@Ann\n\n> Hi')).toContain('Originally posted by @Ann')
  expect(format('@Ann see this\n\n> Hi')).toBe(
    '<p>@Ann see this</p><blockquote><p>Hi</p></blockquote>',
  )
  expect(format('```\n> not a quote\n```')).not.toContain('blockquote')
})
