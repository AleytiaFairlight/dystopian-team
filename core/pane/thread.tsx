import type { EngineInterface } from 'claude-code'

import { pathOf } from '../../scripts/nesting.mjs'
import { livePins } from '../../scripts/pins.mjs'
import { quoteOf } from '../../scripts/quotes.mjs'
import type { Message, Picture, Thread } from '../../types'
import { openComposer } from '../board/compose'
import { moveAsPerson, reactAsPerson } from '../board/posts'
import { openOutside } from '../board/scripts'
import { colorOf, fit } from '../lib/looks'
import { PERSON } from '../lib/names'
import { clock, counted, cut, took } from '../lib/text'
import { lastOf, messagesOf, placesOf } from '../lib/threads'
import { updateOpened, updatePicking } from '../state'
import { Author, Avatar, Presence, Role } from './people'
import { Question } from './questions'
import { cardWidth, fullName, nameOf, voiced } from './view'
import type { PaneInput, View } from './view'

const DRAWN = 60_000
const CUT = 300

const EMOJIS = ['👍', '👎', '👀', '✅', '😂', '🔥', '🚀', '🎉']

function textsOf(posts: Message[]): string[] {
  let used = 0
  return posts
    .toReversed()
    .map(({ text }) => {
      const room = Math.max(DRAWN - used, CUT)
      used += text.length
      return text.length <= room ? text : `${text.slice(0, room)}... (the rest is on the web page)`
    })
    .toReversed()
}

async function openPicture($: EngineInterface, path: string): Promise<void> {
  const { exitCode } = await openOutside($, path)
  if (exitCode !== 0) $.ui.toast("Couldn't open the image.")
}

function Reactions(
  $: EngineInterface,
  e: PaneInput,
  view: View,
  thread: Thread,
  post: Message,
  number: number,
  isOnTop: boolean,
) {
  const { Box, Text, Button, Input } = $.ui.resolve(e)
  const place = `${thread.id}-${isOnTop ? 'pin-' : ''}${number}`
  const isPicking = view.picking === place
  const given = Object.entries(post.reactions ?? {}).filter(([, names]) => names.length > 0)
  const send = (emoji: string) =>
    void reactAsPerson($, thread.id, number, emoji).catch(() =>
      $.ui.toast("Couldn't save your reaction."),
    )
  const reply = () =>
    openComposer($, {
      id: thread.id,
      title: thread.title,
      last: `${fullName(view, post.from)}: ${cut(voiced(view, post.text), CUT)}`,
      start: quoteOf(post, number),
      isQuote: true,
    })
  return (
    <Box flexWrap="wrap" columnGap={2}>
      {given.map(([emoji, names]) => {
        const who = names.map(name => fullName(view, name)).join(', ')
        return (
          <Box key={`who-${place}-${emoji}`} position="relative">
            <Button key={`given-${place}-${emoji}`} plain onPress={() => send(emoji)}>
              <Text bold={names.includes(PERSON)}>{`${emoji} ${names.length}`}</Text>
            </Button>
            <Box
              position="absolute"
              top={1}
              left={0}
              width={cardWidth(e, who.length)}
              display="none"
              hover={{ display: 'flex' }}
              backgroundColor="userMessageBackground"
            >
              <Text wrap="truncate-end">{who}</Text>
            </Box>
          </Box>
        )
      })}
      {post.from !== PERSON && (
        <Button key={`reply-${place}`} plain onPress={reply}>
          <Text dimColor>reply</Text>
        </Button>
      )}
      <Button
        key={`react-${place}`}
        plain
        onPress={() => updatePicking($, now => (now === place ? null : place))}
      >
        <Text dimColor>{isPicking ? 'close' : '+ react'}</Text>
      </Button>
      {isPicking &&
        EMOJIS.map(emoji => (
          <Button key={`pick-${place}-${emoji}`} plain onPress={() => send(emoji)}>
            <Text>{emoji}</Text>
          </Button>
        ))}
      {isPicking && (
        <Input
          key={`pick-name-${place}`}
          placeholder="Any other emoji, or its name, then Enter"
          submitLabel="react"
          rows={1}
          onSubmit={(value: string) => value.trim() && send(value.trim())}
        />
      )}
    </Box>
  )
}

function Attachment($: EngineInterface, e: PaneInput, picture: Picture, place: string) {
  const { Box, Text, Button, Image } = $.ui.resolve(e)
  const open = () =>
    openPicture($, picture.path).catch(() => void $.ui.toast("Couldn't open the image."))
  return (
    <Box key={`picture-${place}`} flexDirection="column" marginTop={1}>
      <Image
        source={{ file: picture.path, format: 'png' }}
        {...fit(picture, e.props.bodyColumns - 10)}
        alt={`Image: ${picture.alt}`}
      />
      <Text dimColor wrap="wrap">
        {picture.alt}
      </Text>
      <Button key={`picture-open-${place}`} plain onPress={open}>
        <Text color="suggestion">open full size</Text>
      </Button>
    </Box>
  )
}

function Post(
  $: EngineInterface,
  e: PaneInput,
  view: View,
  thread: Thread,
  post: Message,
  index: number,
  text: string,
  isOnTop = false,
) {
  const { Box, Text, Markdown } = $.ui.resolve(e)
  const pin = livePins(thread).find(one => one.post === index + 1)
  const place = `${isOnTop ? 'pin-' : ''}${index}`
  const details = [post.where, post.ms && took(post.ms)].filter(Boolean).join(' · ')
  return (
    <Box key={`post-${place}`} gap={1} marginBottom={1}>
      {Avatar($, e, view, post.from)}
      <Box flexDirection="column" flexGrow={1} flexShrink={1}>
        <Box gap={1}>
          {Author($, e, view, post)}
          {Role($, e, view, post.from)}
          <Box flexShrink={0}>{Presence($, e, view, post.from)}</Box>
          <Text dimColor>{`${index === 0 ? 'started this · ' : ''}${clock(post.at)}`}</Text>
          {pin && (
            <Text color="warning">{`pinned${pin.final ? `, final: ${pin.final}` : ''}`}</Text>
          )}
          {post.edited && <Text dimColor>{`edited by ${nameOf(view, post.edited.by)}`}</Text>}
        </Box>
        <Markdown text={voiced(view, text)} />
        {!isOnTop && Question($, e, view, thread, post)}
        {(post.where || post.ms) && (
          <Text dimColor wrap="truncate-end">
            {details}
          </Text>
        )}
        {(post.images ?? []).map((picture, spot) => Attachment($, e, picture, `${place}-${spot}`))}
        {(post.files ?? []).map((file, spot) => (
          <Text key={`file-${place}-${spot}`} dimColor wrap="truncate-end">
            {`file: ${file.name}`}
          </Text>
        ))}
        {Reactions($, e, view, thread, post, index + 1, isOnTop)}
      </Box>
    </Box>
  )
}

export function ThreadPage($: EngineInterface, e: PaneInput, view: View, thread: Thread) {
  const { Box, Text, Button, Select } = $.ui.resolve(e)
  const places = placesOf(view.categories, view.threads)
  const moving = `move-${thread.id}`
  const isMoving = view.picking === moving
  const move = (section: string) => {
    void updatePicking($, () => null)
    if (section === thread.section) return
    void moveAsPerson($, thread.id, section).catch(() => $.ui.toast("Couldn't move the thread."))
  }
  const posts = messagesOf(thread)
  const texts = textsOf(posts)
  const reply = () => {
    const last = lastOf(thread)
    return openComposer($, {
      id: thread.id,
      title: thread.title,
      last: `${fullName(view, last.from)}: ${voiced(view, last.text).slice(0, 300)}`,
    })
  }
  return (
    <Box flexDirection="column" paddingX={1}>
      <Button key="back" onPress={() => updateOpened($, () => null)}>
        <Text color="suggestion">‹ all threads</Text>
      </Button>
      <Text bold wrap="wrap">
        {thread.title}
      </Text>
      <Box gap={1} marginBottom={1}>
        <Text color={colorOf(thread.section)}>{`▪ ${thread.section}`}</Text>
        <Text dimColor>{counted(thread.replies.length, 'reply', 'replies')}</Text>
        {thread.solvedBy && (
          <Text color="success">{`solved by ${nameOf(view, thread.solvedBy)}`}</Text>
        )}
      </Box>
      <Box flexDirection="column" overflowY="scroll">
        {livePins(thread).flatMap(({ post: number }) => {
          const post = posts[number - 1]
          const text = texts[number - 1] ?? ''
          return post ? [Post($, e, view, thread, post, number - 1, text, true)] : []
        })}
        {posts.map((post, index) => Post($, e, view, thread, post, index, texts[index] ?? ''))}
      </Box>
      <Box flexWrap="wrap" columnGap={1}>
        <Button key="reply" onPress={reply}>
          <Text color="suggestion">reply</Text>
        </Button>
        <Text dimColor>·</Text>
        <Button key="move" onPress={() => updatePicking($, () => (isMoving ? null : moving))}>
          <Text color="suggestion">{isMoving ? 'close' : 'move'}</Text>
        </Button>
        {isMoving && (
          <Select
            key="move-to"
            label="Move to"
            value={thread.section}
            options={places.map(one => ({
              value: one.name,
              label: pathOf(view.categories, one.name),
            }))}
            onSelect={move}
          />
        )}
      </Box>
    </Box>
  )
}
