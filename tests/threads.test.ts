import { expect, test } from 'claude-code/testing'

import { build, categoriesOf, placesOf } from '../hooks/lib/threads'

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
