import { expect, test } from 'claude-code/testing'

import { nestedIn, pathOf } from '../../../scripts/nesting.mjs'
import { build, categoriesOf, membersOf, parse, placesOf } from '../hooks/lib/threads'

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
    { type: 'port', port: 'opencode' },
    { ...thread('Bugs'), from: 'Ann' },
  ]
  const events = lines.map(one => JSON.stringify(one)).flatMap(parse)
  expect(events.map(({ type, line }) => [type, line])).toEqual([['thread', 2]])
  expect(membersOf(events, 'OpenCode').map(({ name }) => name)).toEqual(['Ann', 'OpenCode'])
  expect(build(events)).toHaveLength(1)
})
