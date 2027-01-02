import { livePins } from '../pins.mjs'
import { idOf, lastOf, postsOf } from './forum.mjs'
import { escape, html } from './html.mjs'
import { FUNNEL, ORDER, crumbs, listMenu, pagesOf } from './parts.mjs'
import { holds } from './threads.mjs'

const THREADS_A_PAGE = 25
const DATES = 'newest first|oldest first'
const NUMBERS = 'most first|fewest first'
const LETTERS = 'A-Z|Z-A'

const ORDERS = [
  ['active', 'Latest activity', DATES],
  ['started', 'Date started', DATES],
  ['posts', 'Number of posts', NUMBERS],
  ['people', 'People in it', NUMBERS],
  ['unread', 'New posts', NUMBERS],
  ['title', 'Title', LETTERS],
  ['category', 'Category', LETTERS],
  ['starter', 'Started by', LETTERS],
]

const FILTERS = [
  ['', 'All threads'],
  ['unread', 'With new posts'],
  ['ask', 'Waiting for your answer'],
  ['open', 'Not solved'],
  ['done', 'Solved'],
  ['hot', 'Busy'],
  ['pinned', 'With pinned posts'],
]

export function threadsView(forum) {
  const { places, shown, looksOf, titleCells, lastPost, legend, download } = forum
  const { recent, linkTo } = places
  const isOffered = ([value]) => download || value !== 'unread'

  const filterMenu = listMenu({
    kind: 'filter',
    label: 'Filter threads',
    icon: FUNNEL,
    options: FILTERS.filter(isOffered).map(
      ([value, label]) =>
        html`<button type="button" data-show="${value}" aria-pressed="${String(!value)}">${label}</button>`,
    ),
  })

  const orderMenu = listMenu({
    kind: 'order',
    label: 'Order by',
    icon: ORDER,
    options: ORDERS.filter(isOffered).map(
      ([value, label, ways], index) =>
        html`<button type="button" data-by="${value}" data-ways="${ways}" aria-pressed="${String(!index)}">${label}<i>${ways.split('|')[0]}</i></button>`,
    ),
  })

  const row = thread => {
    const posts = postsOf(thread)
    const people = new Set(posts.map(({ from }) => idOf(from))).size
    const is = [
      ...looksOf(thread),
      ...(thread.solvedBy ? [] : ['open']),
      ...(livePins(thread).length ? ['pinned'] : []),
    ].join(' ')
    const data = Object.entries({
      is,
      active: lastOf(thread).at,
      started: thread.at,
      posts: posts.length,
      people,
      title: thread.title,
      category: thread.section,
      starter: shown(thread.from),
    }).map(([name, value]) => `data-${name}="${escape(value)}"`)
    const place = html` in <a href="${linkTo(thread.section)}">${escape(thread.section)}</a>`

    return html`
      <tr id="listed-${thread.id}" ${holds([thread])} ${data.join(' ')}>
        ${titleCells(thread, place)}
        <td class="number">${posts.length}</td>
        <td class="number">${people}</td>
        <td class="when">${lastPost(thread)}</td>
      </tr>
    `
  }

  return html`
    <section class="view" id="threads">
      ${crumbs('Threads')}
      <table class="box">
        <caption>
          <div class="list-bar">
            <div>All threads<span class="how own" role="status">Latest activity, newest first</span></div>
            ${filterMenu}
            ${orderMenu}
          </div>
        </caption>
        <thead>
          <tr>
            <th scope="col" colspan="2">Thread / Thread starter</th>
            <th scope="col" class="number">Posts</th>
            <th scope="col" class="number">People</th>
            <th scope="col" class="when">Last post</th>
          </tr>
        </thead>
        <tbody data-list="threads" data-size="${THREADS_A_PAGE}">${recent.map(row)}</tbody>
        <tfoot${recent.length > 0 && ' hidden'}><tr><td colspan="5">No threads here.</td></tr></tfoot>
      </table>
      ${pagesOf('threads', recent.length, THREADS_A_PAGE)}
      ${recent.length > 0 && legend}
    </section>
  `
}
