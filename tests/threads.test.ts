import { expect, test } from 'claude-code/testing'

import { nestedIn, pathOf } from '../scripts/nesting.mjs'
import { build, categoriesOf, membersOf, parse, placesOf } from '../core/lib/threads'

const base = { at: '2026-12-22T14:00:00Z', from: 'Claude', text: '' }
const category = (section: string, parent?: string) => ({
  ...base,
  type: 'category',
  section,
  ...(parent && { parent }),
})
const order = (...sections: string[]) => ({ ...base, type: 'order', sections })
const thread = (section: string) => ({ ...base, type: 'thread', section, title: section })

test('puts categories in the order the user chose, and new ones last', () => {
  const events = [
    category('Bugs'),
    category('Plans'),
    category('Slow', 'Bugs'),
    category('Broken', 'Bugs'),
    order('plans', 'Bugs'),
    order('Broken', 'Slow'),
    category('Reports'),
    thread('loose'),
  ]
  const names = placesOf(categoriesOf(events), build(events)).map(({ name }) => name)
  expect(names).toEqual(['Plans', 'Bugs', 'Broken', 'Slow', 'Reports', 'loose'])
})

test('nests categories to any depth, in order', () => {
  const categories = categoriesOf([
    category('Archive'),
    category('Oldest', 'Shelf'),
    category('Shelf', 'Archive'),
    category('Closed', 'Archive'),
    category('Dusty', 'Oldest'),
    category('Bugs'),
  ])
  expect(placesOf(categories, []).map(({ name }) => name)).toEqual([
    'Archive',
    'Shelf',
    'Oldest',
    'Dusty',
    'Closed',
    'Bugs',
  ])
  expect(nestedIn(categories, 'Shelf').map(({ name }) => name)).toEqual(['Oldest', 'Dusty'])
  expect(pathOf(categories, 'Dusty')).toBe('Archive / Shelf / Oldest / Dusty')
})

test('the line that names the port is no post, and the lines after it keep their number', () => {
  const lines = [
    { type: 'port', port: 'lantern' },
    { ...thread('Bugs'), from: 'Ann' },
  ]
  const events = lines.map(one => JSON.stringify(one)).flatMap(parse)
  expect(events.map(({ type, line }) => [type, line])).toEqual([['thread', 2]])
  expect(membersOf(events, 'Lantern').map(({ name }) => name)).toEqual(['Ann', 'Lantern'])
  expect(build(events)).toHaveLength(1)
})

test('an old board is read without its control characters, and keeps its keys', () => {
  const question = { blocks: 'the\u001b[2J release', options: ['Yes\u202e', 'No'] }
  const old = {
    ...thread('Bugs'),
    key: 'k\u0007',
    title: 'Ow\u001bls',
    text: 'one\r\ntwo',
    question,
  }
  const [event] = parse(JSON.stringify(old), 0)
  expect(event!.key).toBe('k\u0007')
  expect(build([event!])[0]).toMatchObject({
    title: 'Owls',
    text: 'one\ntwo',
    question: { blocks: 'the[2J release', options: ['Yes', 'No'] },
  })
})

test('a line without a name in it is skipped, and the lines after it keep their number', () => {
  const lines = [
    thread('Bugs'),
    { type: 'removed', at: base.at },
    { ...base, type: 'reply', thread: 1 },
  ]
  const events = lines.map(one => JSON.stringify(one)).flatMap(parse)
  expect(events.map(({ line }) => line)).toEqual([1, 3])
  expect(membersOf(events, 'Claude').map(({ name }) => name)).toEqual(['Claude'])
  expect(build(events)[0]?.replies).toHaveLength(1)
})
