import { nestedIn, pathOf, wayTo } from '../nesting.mjs'
import { openQuestions } from '../questions.mjs'
import { sizeOf } from '../files.mjs'
import { livePins } from '../pins.mjs'
import { byActivity, isPerson, lastOf, postsOf } from './forum.mjs'
import { counted, dateOf, escape, html } from './html.mjs'
import {
  CHECK,
  DOWN,
  FLAME,
  PIN,
  PLUS,
  QUESTION,
  REORDER,
  SMILEY,
  UP,
  box,
  clip,
  crumbs,
  pagesOf,
  solved,
} from './parts.mjs'
import { slug } from './people.mjs'

const HOT = 25
const THREADS_A_PAGE = 10
const POSTS_A_PAGE = 20

const MARKS = {
  ask: ['Waiting for your answer', QUESTION],
  done: ['Solved', CHECK],
  hot: ['Busy', FLAME],
}

export const holds = inside => `data-holds="${inside.map(({ id }) => id).join(' ')}"`

const pinned = thread => {
  const { length } = livePins(thread)
  if (!length) return ''
  const label = counted(length, 'pinned post', 'pinned posts')
  return html`<span class="has-pin" role="img" aria-label="${label}" title="${label}">${PIN}</span> `
}

const caption = (label, about, tools) =>
  html`<caption>${tools}${escape(label)}${about && html`<span>${escape(about)}</span>`}</caption>`

const folderIcon = (look = '') => {
  const [label, mark] = MARKS[look] ?? []
  const about = label ? `role="img" aria-label="${label}" title="${label}"` : 'aria-hidden="true"'
  return html`<span class="folder" data-look="${look}" ${about}>${mark}</span>`
}

const shift = (name, step, isEnd) => {
  const way = step < 0 ? 'up' : 'down'
  const label = `Move ${escape(name)} ${way}`
  return html`<button type="button" data-name="${escape(name)}" data-step="${step}" title="${label}" aria-label="${label}"${isEnd && ' disabled'}>${step < 0 ? UP : DOWN}</button>`
}

const shifts = (name, siblings, parent = '') =>
  siblings.length > 1 &&
  html`
    <div class="shifts" data-parent="${escape(parent)}">
      ${shift(name, -1, siblings[0] === name)}
      ${shift(name, 1, siblings.at(-1) === name)}
    </div>
  `

export function placesIn({ threads, categories }) {
  const recent = [...threads].sort(byActivity)
  const inSections = Object.groupBy(recent, ({ section }) => section)
  const categoryOf = name => categories.find(one => one.name === name)
  const parentOf = name => categoryOf(name)?.parent
  const subsOf = name => categories.filter(({ parent }) => parent === name).map(one => one.name)
  const under = name => [name, ...nestedIn(categories, name).map(one => one.name)]
  const within = name => {
    const inside = new Set(under(name))
    return recent.filter(({ section }) => inside.has(section))
  }
  const isFolder = name => subsOf(name).length > 0 || within(name).length > THREADS_A_PAGE
  const names = [...categories.map(({ name }) => name), ...Object.keys(inSections)]
  const tops = [...new Set(names)].filter(name => !parentOf(name))
  const linkTo = name => {
    if (parentOf(name)) return `#in-${slug(name)}`
    return `#${isFolder(name) ? 'all' : 'box-in'}-${slug(name)}`
  }
  return {
    recent,
    parentOf,
    inSections,
    subsOf,
    aboutOf: name => categoryOf(name)?.about,
    linkTo,
    pathOf: name => pathOf(categories, name),
    crumbsTo: name =>
      wayTo(categories, name).map(one =>
        parentOf(one) || isFolder(one)
          ? `<a href="${linkTo(one)}">${escape(one)}</a>`
          : escape(one),
      ),
    within,
    isFolder,
    tops,
    inOrder: tops.flatMap(under),
  }
}

export function threadParts({ threads, user, download }) {
  const asked = new Set(openQuestions(threads).map(({ thread }) => thread.id))

  const looksOf = ({ id, solvedBy, replies }) =>
    [asked.has(id) && 'ask', solvedBy && 'done', replies.length >= HOT && 'hot'].filter(Boolean)

  const folderOf = inside => {
    if (!inside.length) return folderIcon('empty')
    return folderIcon(inside.some(({ id }) => asked.has(id)) ? 'ask' : '')
  }

  const legendItem = ([label, icon, kind = '']) => html`<li class="${kind}">${icon}${label}</li>`

  const legend = html`
    <div class="legend">
      <ul>
        ${(download
          ? [
              ['New posts', folderIcon(), 'unread'],
              ['Nothing new', folderIcon()],
            ]
          : []
        ).map(legendItem)}
        ${Object.entries(MARKS).map(([look, [label]]) => legendItem([label, folderIcon(look)]))}
      </ul>
      ${download && '<button type="button" class="button all-seen">Mark all as read</button>'}
    </div>
  `

  const lastPost = thread => html`
    <a href="#thread-${thread.id}-post-${thread.replies.length + 1}">${dateOf(lastOf(thread).at)}</a>
    <br>by ${user(lastOf(thread).from)}
  `

  const titleCells = (thread, place) => html`
    <td class="icon">${folderIcon(looksOf(thread)[0])}</td>
    <td>
      ${solved(thread)}${pinned(thread)}
      <a class="title" href="#thread-${thread.id}">${escape(thread.title)}</a>
      <div class="small">
        Started by ${user(thread.from)}, ${dateOf(thread.at)}${place}${clip(postsOf(thread))}
      </div>
    </td>
  `

  const row = thread => html`
    <tr data-find="${escape(`${thread.title} ${thread.section}`)}" ${holds([thread])}>
      ${titleCells(thread)}
      <td class="number">${thread.replies.length}</td>
      <td class="when">${lastPost(thread)}</td>
    </tr>
  `

  const listing = (id, name, inside, about, isHome, tools) => html`
    <table class="box" id="box-${id}">
      ${caption(name, about, tools)}
      <thead>
        <tr>
          <th scope="col" colspan="2">Thread / Thread starter</th>
          <th scope="col" class="number">Replies</th>
          <th scope="col" class="when">Last post</th>
        </tr>
      </thead>
      <tbody data-list="${id}" data-size="${THREADS_A_PAGE}"${isHome && ' data-home'}>
        ${inside.length ? inside.map(row) : '<tr><td colspan="4">No threads here yet.</td></tr>'}
      </tbody>
    </table>
    ${pagesOf(id, inside.length, THREADS_A_PAGE)}
  `

  return { lastPost, listing, looksOf, folderOf, legend, titleCells }
}

export function forumViews(forum) {
  const { threads, all, people, shouts, download } = forum
  const { user, inline, lastPost, listing, folderOf, legend } = forum
  const { parentOf, inSections, aboutOf, subsOf, within, isFolder, tops, crumbsTo } = forum.places
  const used = download ? tops : tops.filter(name => within(name).length)
  const canOrder = used.length > 1 || used.some(name => subsOf(name).length > 1)
  const reorder = html`
    <button type="button" class="button order-mode own" aria-pressed="false">${REORDER}<span>Reorder</span></button>
  `
  const newMenu = parent => html`
    <details class="list-menu new-menu">
      <summary class="button">${PLUS}New${DOWN}</summary>
      <div>
        <a href="#new">Thread</a>
        <a href="#category" data-parent="${escape(parent)}">Category</a>
      </div>
    </details>
  `
  const startsIn = (parent, hasOrder) =>
    download && html`<div class="starts">${hasOrder && reorder}${newMenu(parent)}</div>`

  const folderRow = (id, label, inside, about, tools) => html`
    <tr ${holds(inside)}>
      <td class="icon">${folderOf(inside)}${tools}</td>
      <td>
        <a class="title" href="#${id}">${escape(label)}</a>
        ${about && html`<div class="small">${escape(about)}</div>`}
      </td>
      <td class="number">${inside.length}</td>
      <td class="when">${inside[0] ? lastPost(inside[0]) : 'No threads yet'}</td>
    </tr>
  `

  const folder = (name, tools) => html`
    <table class="box" id="box-in-${slug(name)}">
      ${caption(name, aboutOf(name), tools)}
      <thead>
        <tr>
          <th scope="col" colspan="2">Subcategory</th>
          <th scope="col" class="number">Threads</th>
          <th scope="col" class="when">Last post</th>
        </tr>
      </thead>
      <tbody>
        ${folderRow(`all-${slug(name)}`, 'All threads', within(name))}
        ${subsOf(name).map((sub, _, subs) => folderRow(`in-${slug(sub)}`, sub, within(sub), aboutOf(sub), download && shifts(sub, subs, name)))}
      </tbody>
    </table>
  `

  const sectionView = ({ id, path, label, inside, about, isHome, parent }) => html`
    <section class="view" id="${id}">
      ${crumbs(...path)}
      ${startsIn(parent)}
      ${
        inside.length
          ? listing(`list-${id}`, label, inside, about, isHome)
          : box(escape(label), '<p class="stats">No threads here yet.</p>')
      }
    </section>
  `

  const folderView = name => html`
    <section class="view" id="in-${slug(name)}">
      ${crumbs(...crumbsTo(parentOf(name)), escape(name))}
      ${startsIn(name, subsOf(name).length > 1)}
      ${folder(name)}
    </section>
  `

  const viewOf = name =>
    sectionView({
      id: `in-${slug(name)}`,
      path: [...crumbsTo(parentOf(name)), escape(name)],
      label: name,
      inside: within(name),
      about: aboutOf(name),
      parent: name,
    })

  const viewsIn = name => [
    sectionView({
      id: `all-${slug(name)}`,
      path: [...(parentOf(name) ? crumbsTo(name) : [escape(name)]), 'All threads'],
      label: `All threads in ${name}`,
      inside: within(name),
      about: aboutOf(name),
      isHome: !parentOf(name),
      parent: name,
    }),
    ...subsOf(name).flatMap(sub =>
      subsOf(sub).length ? [folderView(sub), ...viewsIn(sub)] : [viewOf(sub)],
    ),
  ]

  const shoutLine = ({ at, text }) =>
    html`<li><time>[${dateOf(at)}]</time> <b>${escape(forum.shown('User'))}</b>: ${inline(text)}</li>`

  const shoutInput = html`
    <div class="shout-row own">
      <input type="text" maxlength="500" aria-label="Shout to everyone" placeholder="Shout something to everyone">
      <button type="button" class="button">Shout</button>
      <span class="small state" role="status"></span>
      <div class="names"></div>
    </div>
  `

  const noShouts =
    '<li class="small">No shouts yet. Whatever you write here goes to every agent.</li>'

  const shoutbox = html`
    <div class="box shoutbox" id="shoutbox">
      <h3>Shoutbox</h3>
      <ul class="shouts" tabindex="0" aria-label="Shouts, newest first">
        ${shouts.length ? [...shouts].reverse().map(shoutLine) : noShouts}
      </ul>
      ${download && shoutInput}
    </div>
  `

  const statistics = html`
    <div class="stats">
      <p>
        Threads: <b>${threads.length}</b> &nbsp; Posts: <b>${all.length}</b> &nbsp; 
        Members: <b>${people.length}</b> &nbsp; 
        Solved: <b>${threads.filter(one => one.solvedBy).length}</b>
      </p>
      <p><a href="#members">Show all members</a></p>
      <p>${people.map(({ name }) => user(name)).join(', ')}</p>
    </div>
  `

  const section = name =>
    isFolder(name)
      ? folder(name, download && shifts(name, used))
      : listing(
          `in-${slug(name)}`,
          name,
          inSections[name] ?? [],
          aboutOf(name),
          true,
          download && shifts(name, used),
        )

  const index = html`
    <section class="view index">
      ${(download || shouts.length > 0) && shoutbox}
      ${startsIn('', canOrder)}
      ${used.length ? used.map(section) : '<p>There are no threads yet.</p>'}
      ${threads.length > 0 && legend}
      ${box('Forum statistics', statistics)}
    </section>
  `

  return [index, ...used.filter(isFolder).flatMap(viewsIn)]
}

export const fileLine = ({ name, size, href, isText }) => html`
  <li class="file">
    <b>${escape(name)}</b>
    <span class="small">${sizeOf(size)}</span>
    ${href && isText && html`<button type="button" class="button file-view" data-href="${href}" data-name="${escape(name)}">View</button>`}
    ${href && html`<a class="button" href="${href}" download="${escape(name)}">Download</a>`}
  </li>
`

export function topicViews(forum) {
  const { threads, pictures, download } = forum
  const { user, face, status, pips, facts, format, question } = forum
  const { crumbsTo } = forum.places

  const picture = (id, { path, alt }) =>
    pictures[path]
      ? html`
          <figure id="${id}">
            <img src="${pictures[path].full}" alt="${escape(alt)}">
            <figcaption>Attached image: ${escape(alt)}</figcaption>
          </figure>
        `
      : html`<p class="small">Attached image is no longer available: ${escape(alt)}</p>`

  const reactions = (post, thread, place, canReact) => {
    const given = Object.entries(post.reactions ?? {}).filter(([, names]) => names.length)
    const total = given.reduce((sum, [, names]) => sum + names.length, 0)
    if (!given.length && !canReact) return ''

    const target = `data-thread="${thread.id}" data-post="${place}"`

    const one = ([emoji, names]) =>
      canReact
        ? html`<button type="button" class="emoji" ${target} data-emoji="${escape(emoji)}" aria-label="${escape(emoji)} ${names.length}" aria-pressed="${names.some(isPerson)}">${escape(emoji)}</button>`
        : html`<span class="emoji">${escape(emoji)}</span>`

    const line = ([emoji, names]) =>
      html`<li><span>${escape(emoji)}</span><span>${escape(names.map(forum.shown).join(', '))}</span></li>`

    const stack = html`
      <div class="stack" tabindex="0" role="group" aria-label="${counted(total, 'reaction', 'reactions')}">
        ${given.map(one)}
        <span class="total">${total}</span>
        <ul class="reacted">${given.map(line)}</ul>
      </div>
    `

    return html`
      <div class="reactions${!given.length && ' empty'}">
        ${canReact && html`<button type="button" class="react-open" ${target} title="Add a reaction" aria-label="React to post ${place}" aria-haspopup="dialog">${SMILEY}</button>`}
        ${given.length > 0 && stack}
      </div>
    `
  }

  const replyButton = ({ from }, place) => {
    const name = escape(forum.shown(from))
    const label = `Reply to ${name}, post ${place}`
    return html`<button type="button" class="to" data-name="${name}" aria-label="${label}">Reply</button>`
  }

  const linkButton = (kind, label, about, data, hasDialog) =>
    html`<button type="button" class="${kind}" aria-label="${about}"${hasDialog && ' aria-haspopup="dialog"'} ${data}>${label}</button>`

  const editButton = (thread, post, place) => {
    const { text, edited } = post
    const about = { thread: thread.id, post: place, version: edited?.version ?? 1, text }
    const data = place === 1 && isPerson(post.from) ? { ...about, title: thread.title } : about
    return linkButton(
      'edit',
      'Edit',
      `Edit post ${place}`,
      `data-edit="${escape(JSON.stringify(data))}"`,
      true,
    )
  }

  const pinButton = (thread, place, isOn) =>
    linkButton(
      'pin-it',
      isOn ? 'Unpin' : 'Pin',
      `${isOn ? 'Unpin' : 'Pin'} post ${place}`,
      `data-thread="${thread.id}" data-post="${place}" data-on="${isOn ? '' : 'yes'}"`,
    )

  const actions = (thread, post, place, canAnswer) => {
    const isPinned = livePins(thread).some(one => one.post === place)
    const canEdit = download && !post.question && (isPerson(post.from) || isPinned)
    const reply = canAnswer && replyButton(post, place)
    const pin = download && !post.question && pinButton(thread, place, isPinned)
    const edit = canEdit && editButton(thread, post, place)
    const move =
      download &&
      place === 1 &&
      '<button type="button" class="move" aria-haspopup="dialog">Move</button>'
    const shown = [reply, edit, pin, move].filter(Boolean)
    return shown.length > 0 && html`<span class="does">${shown.join(' &middot; ')}</span>`
  }

  const history = ({ edited, versions = [] }) => {
    if (!edited) return ''
    const old = ({ by, at, text, title }, index) => html`
      <li>
        <b>Version ${index + 1}</b> by ${user(by)}, ${dateOf(at)}
        ${title && html`<div>${escape(title)}</div>`}
        <div class="text">${format(text)}</div>
      </li>
    `
    return html`
      <details class="versions small">
        <summary>Edited by ${escape(forum.shown(edited.by))}, ${dateOf(edited.at)}</summary>
        <ol>${versions.map(old).reverse()}</ol>
      </details>
    `
  }

  const message = (thread, post, place) => {
    const id = `thread-${thread.id}-post-${place}`
    const images = post.images ?? []
    const files = post.files ?? []
    const words = [
      forum.voiced(post.text),
      post.where ?? '',
      ...images.map(one => one.alt),
      ...files.map(one => one.name),
    ]
      .join(' ')
      .trim()
    const details = [post.where, post.ms && `${post.ms} ms`].filter(Boolean)
    const canAnswer = download && !isPerson(post.from)
    return html`
      <article class="post" id="${id}" data-at="${escape(post.at)}"${isPerson(post.from) && ' data-own'} data-find="${escape(words)}">
        <div class="bar">
          <span>${dateOf(post.at)}</span>
          <span>${actions(thread, post, place, canAnswer)}<a href="#${id}">#${place}</a></span>
        </div>
        <div class="inner">
          <div class="who">
            <div class="name">${user(post.from)}</div>
            ${status(post.from)}
            ${pips(post.from)}
            ${face(post.from)}
            ${forum.chips(post.from)}
            ${facts(post.from)}
          </div>
          <div class="said">
            <div class="text">${format(post.text)}</div>
            ${question(thread, post)}
            ${details.map(one => html`<p class="small">${escape(one)}</p>`)}
            ${images.map((one, index) => picture(`${id}-image-${index + 1}`, one))}
            ${files.length > 0 && html`<ul class="files">${files.map(fileLine)}</ul>`}
            ${history(post)}
            ${reactions(post, thread, place, canAnswer)}
          </div>
        </div>
      </article>
    `
  }

  const pin = (thread, { post: place, by, final }) => {
    const post = postsOf(thread)[place - 1]
    const { edited } = post
    const href = `#thread-${thread.id}-post-${place}`
    const files = post.files ?? []
    const changed = edited
      ? html`Last changed by ${user(edited.by)}, ${dateOf(edited.at)}`
      : html`Posted ${dateOf(post.at)}`
    return html`
      <article class="pinned">
        <header>
          ${face(post.from)}
          <div>
            <b>${user(post.from)}</b>
            <div class="small">Pinned by ${user(by)}</div>
          </div>
          ${final && html`<span class="final">Final: <code>${escape(final)}</code></span>`}
          <span class="pin-mark" title="Pinned">${PIN}</span>
        </header>
        <div class="text" tabindex="0" role="region" aria-label="Pinned post by ${escape(forum.shown(post.from))}">${format(post.text)}</div>
        <footer class="small">
          <span>${changed}</span>
          ${files.length > 0 && html`<span class="clip">${counted(files.length, 'file', 'files')}</span>`}
          <span class="pin-tools">
            ${download && !post.question && html`<span class="does">${editButton(thread, post, place)} &middot; ${pinButton(thread, place, true)}</span>`}
            <a href="${href}">Go to post #${place}</a>
          </span>
        </footer>
      </article>
    `
  }

  const pinsOf = thread => {
    const pins = livePins(thread)
    return (
      pins.length > 0 &&
      html`<section class="pins" aria-label="Pinned posts">${pins.map(one => pin(thread, one))}</section>`
    )
  }

  const step = (other, label) =>
    other ? `<a class="button" href="#thread-${other.id}">${label}</a>` : '<span></span>'

  const topic = (thread, index) => {
    const id = `thread-${thread.id}`
    const posts = postsOf(thread)

    const jump = html`
      <nav class="jump" aria-label="Other threads">
        ${step(threads[index - 1], '&laquo; Previous thread')}
        <a class="button" href="#top">Back to forum</a>
        ${step(threads[index + 1], 'Next thread &raquo;')}
      </nav>
    `

    return html`
      <section class="view" id="${id}" data-section="${escape(thread.section)}">
        ${crumbs(...crumbsTo(thread.section), escape(thread.title))}
        <h2>${solved(thread)}${escape(thread.title)}</h2>
        ${jump}
        ${pinsOf(thread)}
        ${pagesOf(id, posts.length, POSTS_A_PAGE, 'top')}
        <div data-list="${id}" data-size="${POSTS_A_PAGE}">
          ${posts.map((post, number) => message(thread, post, number + 1))}
        </div>
        ${pagesOf(id, posts.length, POSTS_A_PAGE)}
        ${jump}
      </section>
    `
  }

  return threads.map(topic)
}

export const postCount = ({ written }) =>
  written.length ? counted(written.length, 'post', 'posts') : 'No posts yet'
