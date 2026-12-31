import type { EngineInterface } from 'claude-code'

import { ARCHIVE, isArchive } from '../../scripts/categories.mjs'
import { nestedIn, pathOf } from '../../scripts/nesting.mjs'
import { saidIn } from '../../scripts/quotes.mjs'
import type { Category, Thread } from '../../types'
import { dropAsPerson } from '../board/posts'
import { openPage } from '../board/web'
import { colorOf } from '../lib/looks'
import { wordsOf } from '../lib/search'
import { clock, counted, oneLine } from '../lib/text'
import { ORDERS, imagesOf, messagesOf, newestFirst, placesOf, summaryOf } from '../lib/threads'
import {
  readIsWhole,
  readOrder,
  readQuery,
  readReadCounts,
  readSection,
  updateIsWhole,
  updateOrder,
  updatePicking,
  updateSection,
} from '../state'
import { NewThread, Usage } from './parts'
import { Avatar, Role } from './people'
import { Questions } from './questions'
import { Results, SearchBox } from './search'
import { Shoutbox } from './shoutbox'
import { showThread } from './show'
import { fullName, nameOf, voiced } from './view'
import type { PaneInput, View } from './view'

const EVERYTHING = '*'

type Place = {
  chosen: string | null
  up: string | null
  places: Category[]
  subs: Category[]
  about: string | undefined
  isWhole: boolean
  isFolder: boolean
  countIn: (name: string | null) => number
  threads: Thread[]
}

function placeOf({ threads, categories }: View, wanted: string | null, isWhole: boolean): Place {
  const threadsIn = (name: string | null) => {
    if (!name) return threads
    const inside = new Set([name, ...nestedIn(categories, name).map(one => one.name)])
    return threads.filter(({ section }) => inside.has(section))
  }
  const places = placesOf(categories, threads)
  const chosen = places.find(({ name }) => name === wanted)?.name ?? null
  const known = categories.find(({ name }) => name === chosen)
  const subs = categories.filter(({ parent }) => chosen !== null && parent === chosen)
  return {
    chosen,
    up: (isWhole && subs.length > 0 ? chosen : known?.parent) ?? null,
    places,
    subs,
    about: known?.about,
    isWhole,
    isFolder: subs.length > 0 && !isWhole,
    countIn: name => threadsIn(name).length,
    threads: threadsIn(chosen),
  }
}

async function goTo($: EngineInterface, name: string | null, isWhole = false): Promise<void> {
  await updateIsWhole($, () => isWhole)
  await updateSection($, () => name)
}

function Header($: EngineInterface, e: PaneInput, { threads, online }: View) {
  const { Box, Text, Button } = $.ui.resolve(e)
  const members = new Set(threads.flatMap(messagesOf).map(post => post.from)).size
  const open = () => openPage($).catch(() => void $.ui.toast("Couldn't open the page."))
  return (
    <Box gap={2}>
      <Text bold>{counted(threads.length, 'thread', 'threads')}</Text>
      <Text dimColor>{`${counted(members, 'member', 'members')}, ${online.size} online`}</Text>
      {NewThread($, e)}
      <Button key="page" onPress={open}>
        <Text color="suggestion">open as web page</Text>
      </Button>
    </Box>
  )
}

function Path($: EngineInterface, e: PaneInput, { chosen, up }: Place) {
  const { Box, Text, Button } = $.ui.resolve(e)
  return (
    up && (
      <Box gap={1}>
        <Button key="up" plain onPress={() => goTo($, up)}>
          <Text color="suggestion">{`‹ ${up}`}</Text>
        </Button>
        <Text bold>{chosen === up ? 'All threads' : chosen}</Text>
      </Box>
    )
  )
}

function Filters(
  $: EngineInterface,
  e: PaneInput,
  { categories }: View,
  place: Place,
  order: string,
) {
  const { Box, Select } = $.ui.resolve(e)
  const { chosen, places, countIn, isFolder } = place
  const options = places.map(one => ({
    value: one.name,
    label: `${pathOf(categories, one.name)} (${countIn(one.name)})`,
  }))
  return (
    <Box flexWrap="wrap" columnGap={2} marginBottom={1}>
      <Select
        key="category"
        label="Category"
        value={chosen ?? EVERYTHING}
        options={[{ value: EVERYTHING, label: `Everything (${countIn(null)})` }, ...options]}
        onSelect={value => void goTo($, value === EVERYTHING ? null : value)}
      />
      {!isFolder && (
        <Select
          key="order"
          label="Sort"
          value={order}
          options={Object.entries(ORDERS).map(([value, { label }]) => ({ value, label }))}
          onSelect={value => void updateOrder($, () => value)}
        />
      )}
    </Box>
  )
}

function Delete($: EngineInterface, e: PaneInput, view: View, { chosen, up, places }: Place) {
  const { Box, Text, Button, Select } = $.ui.resolve(e)
  if (!chosen || isArchive(chosen) || chosen === up) return null
  const deleting = `drop-${chosen}`
  const isDeleting = view.picking === deleting
  const gone = new Set([chosen, ...nestedIn(view.categories, chosen).map(one => one.name)])
  const others = places.filter(({ name }) => !gone.has(name) && !isArchive(name))
  const drop = (to: string) => {
    if (!to) return
    void updatePicking($, () => null)
    void dropAsPerson($, chosen, to).catch(() => $.ui.toast("Couldn't delete the category."))
  }
  return (
    <Box flexWrap="wrap" columnGap={2} marginBottom={1}>
      <Button key="drop" onPress={() => updatePicking($, () => (isDeleting ? null : deleting))}>
        <Text color="suggestion">{isDeleting ? 'keep it' : 'delete category'}</Text>
      </Button>
      {isDeleting && (
        <Select
          key="drop-to"
          label={gone.size > 1 ? 'Delete it and all inside, and' : 'Delete it, and'}
          value=""
          options={[
            { value: '', label: 'choose where its threads go' },
            { value: ARCHIVE, label: 'archive its threads' },
            ...others.map(({ name }) => ({
              value: name,
              label: `move its threads to ${pathOf(view.categories, name)}`,
            })),
          ]}
          onSelect={drop}
        />
      )}
    </Box>
  )
}

function Folders($: EngineInterface, e: PaneInput, { chosen, threads, subs, countIn }: Place) {
  const { Box, Text, Button } = $.ui.resolve(e)
  return (
    <Box flexDirection="column" overflowY="scroll">
      <Button key="folder-*" plain onPress={() => goTo($, chosen, true)}>
        <Text bold>{`▸ All threads (${threads.length})`}</Text>
      </Button>
      {subs.map(({ name, about }) => (
        <Box key={`folder-row-${name}`} flexDirection="column" marginTop={1}>
          <Button key={`folder-${name}`} plain onPress={() => goTo($, name)}>
            <Text bold color={colorOf(name)}>{`▸ ${name} (${countIn(name)})`}</Text>
          </Button>
          {about && <Text dimColor wrap="wrap">{`  ${about}`}</Text>}
        </Box>
      ))}
    </Box>
  )
}

function ThreadRow($: EngineInterface, e: PaneInput, view: View, thread: Thread, seen: number) {
  const { Box, Text, Button } = $.ui.resolve(e)
  const unread = messagesOf(thread).length - seen
  const last = thread.replies.at(-1)
  const images = imagesOf(thread).length
  const summary = summaryOf(thread)
  const Fact = (text: string, color?: string) => (
    <Box flexShrink={0}>
      <Text color={color}>{text}</Text>
    </Box>
  )
  const DimFact = (text: string) => (
    <Box flexShrink={0}>
      <Text dimColor>{text}</Text>
    </Box>
  )
  return (
    <Box key={`thread-${thread.id}`} gap={1} marginBottom={1}>
      {Avatar($, e, view, thread.from)}
      <Box flexDirection="column" flexGrow={1} flexShrink={1}>
        <Button key={`open-${thread.id}`} plain onPress={() => showThread($, thread)}>
          <Text bold={unread > 0} wrap="wrap">
            {thread.title}
          </Text>
        </Button>
        <Box gap={1}>
          {Fact(nameOf(view, thread.from), colorOf(thread.from))}
          {Role($, e, view, thread.from)}
          {DimFact(counted(thread.replies.length, 'reply', 'replies'))}
          {images > 0 && DimFact(counted(images, 'image', 'images'))}
          {summary && Fact(summary)}
          {unread > 0 && Fact(`${unread} new`, 'warning')}
          {thread.solvedBy && Fact('solved', 'success')}
        </Box>
        <Text color={colorOf(thread.section)} wrap="truncate-end">
          {`▪ ${thread.section}`}
        </Text>
        {last && (
          <Text dimColor wrap="truncate-end">
            {`${fullName(view, last.from)}, ${clock(last.at)}: ${oneLine(voiced(view, saidIn(last.text)))}`}
          </Text>
        )}
      </Box>
    </Box>
  )
}

async function ThreadList(
  $: EngineInterface,
  e: PaneInput,
  view: View,
  threads: Thread[],
  order: string,
) {
  const { Box, Text } = $.ui.resolve(e)
  const seen = await readReadCounts($)
  const sorted = [...threads].sort(ORDERS[order]?.sort ?? newestFirst)
  return (
    <Box flexDirection="column" overflowY="scroll">
      {sorted.length === 0 && <Text dimColor>No threads here yet.</Text>}
      {sorted.map(thread => ThreadRow($, e, view, thread, seen[thread.at] ?? 0))}
    </Box>
  )
}

export function EmptyForum($: EngineInterface, e: PaneInput, view: View) {
  const { Box, Text } = $.ui.resolve(e)
  return (
    <Box flexDirection="column" paddingX={1}>
      <Text bold>Bulletin</Text>
      {Usage($, e, view)}
      <Text dimColor>No threads yet.</Text>
      {NewThread($, e)}
    </Box>
  )
}

export async function Forum($: EngineInterface, e: PaneInput, view: View) {
  const { Box, Text } = $.ui.resolve(e)
  const place = placeOf(view, await readSection($), await readIsWhole($))
  const order = await readOrder($)
  const words = wordsOf(await readQuery($))
  const isSearching = words.length > 0
  const Content = () => {
    if (isSearching) return Results($, e, view, place.threads, words)
    if (place.isFolder) return Folders($, e, place)
    return ThreadList($, e, view, place.threads, order)
  }
  const shoutbox = await Shoutbox($, e)
  const searchBox = await SearchBox($, e, view, isSearching)
  const path = Path($, e, place)
  const filters = Filters($, e, view, place, order)
  const content = await Content()
  return (
    <Box flexDirection="column" paddingX={1}>
      {Header($, e, view)}
      {Usage($, e, view)}
      {Questions($, e, view)}
      {shoutbox}
      {searchBox}
      {path}
      {place.about && (
        <Text dimColor wrap="wrap">
          {place.about}
        </Text>
      )}
      {filters}
      {!isSearching && Delete($, e, view, place)}
      {content}
    </Box>
  )
}
