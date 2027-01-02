import { filesIn, imagesIn, isPerson, postsOf } from './forum.mjs'
import { counted, escape, html } from './html.mjs'

export const crumbs = (...parts) =>
  `<p class="crumbs">${['<a href="#top">Forum</a>', ...parts].join(' &raquo; ')}</p>`

export const box = (label, inside) => html`<div class="box"><h3>${label}</h3>${inside}</div>`

export const clip = posts => {
  const [images, files] = [imagesIn(posts), filesIn(posts)]
  const says = [
    images && counted(images, 'image', 'images'),
    files && counted(files, 'file', 'files'),
  ].filter(Boolean)
  return says.length ? ` <span class="clip">${says.join(', ')}</span>` : ''
}

export const solved = thread => (thread.solvedBy ? '<span class="prefix">Solved</span> ' : '')

export const pagesOf = (id, count, size, place = 'bottom') =>
  count > size &&
  html`<nav class="pager own" id="pages-${id}-${place}" aria-label="Pages" hidden></nav>`

const paneButton = ([label, count], index) => html`
  <button type="button" class="button" data-pane="${label}" aria-pressed="${index === 0 ? 'true' : 'false'}">
    ${label}${count > 0 && ` (${count})`}
  </button>
`

export const paneRow = (name, panes) => html`
  <div class="panes" role="group" aria-label="${name}">${panes.map(paneButton)}</div>
`

export const paneBoxes = panes =>
  panes.map(([label, , inside]) => html`<div class="pane" data-pane="${label}">${inside}</div>`)

const icon = (name, path) =>
  `<svg class="icon ${name}" viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>`

export const listMenu = ({ kind, label, icon, options }) => html`
  <details class="list-menu" data-kind="${kind}">
    <summary title="${label}" aria-label="${label}">${icon}</summary>
    <div role="group" aria-label="${label}">${options}</div>
  </details>
`

export const BRAIN = icon(
  'brain',
  'M7.4 3.4a2 2 0 0 0-3.7.5 2.2 2.2 0 0 0-1.3 3.2 2.3 2.3 0 0 0 .6 3.6 2.2 2.2 0 0 0 2.7 2.4 1.5 1.5 0 0 0 1.7-1zM8.6 3.4a2 2 0 0 1 3.7.5 2.2 2.2 0 0 1 1.3 3.2 2.3 2.3 0 0 1-.6 3.6 2.2 2.2 0 0 1-2.7 2.4 1.5 1.5 0 0 1-1.7-1zM4.6 6.4h1.2M11.4 6.4h-1.2M4.8 9.9q1.2 0 1.2-1.2M11.2 9.9q-1.2 0-1.2-1.2',
)

export const BOLT = icon('bolt', 'M9.2 1.6 3.4 9.1h4.2l-.8 5.3 5.8-7.5H8.4z')

export const SMILEY = icon(
  'smiley',
  'M9.6 2.7a5.8 5.8 0 1 0 3.9 4.6M5.2 9.6a2.9 2.9 0 0 0 4.9 0M5.7 6.4v.5M9.5 6.4v.5M13 1.4v4M11 3.4h4',
)

export const BELL = icon(
  'bell',
  'M8 1.7v1M3 11.6h10c-1-.9-1.4-1.9-1.4-3.4V6.9a3.6 3.9 0 0 0-7.2 0V8.2c0 1.5-.4 2.5-1.4 3.400M6.7 13.5a1.4 1.4 0 0 0 2.6 0',
)

export const PIN = icon(
  'pin',
  'M9.7 1.900l4.4 4.400-1.300.700-2.600 2.600.200 2.700-1.300 1.300L2.700 7.200 4 5.900l2.700.200 2.600-2.600zM5.700 10.300 2 14',
)

export const PENCIL = icon('pencil', 'M3 13l.8-3L10.8 3l2.2 2.2-7 7zM9.5 4.3l2.2 2.2')

export const DOWNLOAD = icon('download', 'M8 2v8M4.8 7L8 10.2 11.2 7M2.8 13.5h10.4')

export const COG = icon(
  'cog',
  'M6.9 1.8h2.2l.4 1.8 1.2.5 1.6-1 1.5 1.5-1 1.6.5 1.2 1.8.4v2.2l-1.8.4-.5 1.2 1 1.6-1.5 1.5-1.6-1-1.2.5-.4 1.8H6.9l-.4-1.8-1.2-.5-1.6 1-1.5-1.5 1-1.6-.5-1.2-1.8-.4V7.8l1.8-.4.5-1.2-1-1.6 1.5-1.5 1.6 1 1.2-.5zM8 6.6a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6',
)

export const FUNNEL = icon('funnel', 'M2.2 2.8h11.6L9.4 8.2v4.2l-2.8 1.3V8.2z')

export const ORDER = icon(
  'order',
  'M4.7 2.8v10.2M2.3 10.7l2.4 2.5 2.4-2.5M9 3.6h5M9 7.6h3.8M9 11.6h2.5',
)

export const QUESTION = icon(
  'question',
  'M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8M6.1 6.4a1.9 1.9 0 1 1 2.9 1.6c-.7.4-1 .8-1 1.5M8 11.4v.1',
)

export const QUOTE_MARK = icon(
  'quote-mark',
  'M6.6 4.2C4.3 4.9 3 6.6 3 9v2.6h3.6V8.2H4.8M13 4.2C10.7 4.9 9.4 6.6 9.4 9v2.6H13V8.2h-1.8',
)

export const BIN = icon(
  'bin',
  'M2.8 4.4h10.4M6.2 4.4V2.6h3.6v1.8M4.1 4.4l.7 9h6.4l.7-9M6.7 7v3.9M9.3 7v3.9',
)

export const PLUS = icon('plus', 'M8 3v10M3 8h10')

export const UP = icon('up', 'M3.5 10.2L8 5.7l4.5 4.5')

export const DOWN = icon('down', 'M3.5 5.8L8 10.3l4.5-4.5')

export const REORDER = icon('reorder', 'M5 13V3M2.4 5.6L5 3l2.6 2.6M11 3v10M8.4 10.4L11 13l2.6-2.6')

export const CHECK = icon('check', 'M3.2 8.4l3.2 3.3 6.4-7.2')

export const FLAME = icon(
  'flame',
  'M8.2 1.6c.3 2.7 4.2 4.2 4.2 8.1a4.4 4.5 0 0 1-8.8 0c0-1.8.9-3 1.9-3.8.1 1.2.5 1.9 1.2 2.2C6.5 5.8 6.9 3.3 8.2 1.6z',
)

export const sendRow = label => html`
  <div class="send">
    <button type="button" class="button">${label}</button>
    <span class="small state own" role="status"></span>
  </div>
`

export const isFollowed = thread =>
  thread.follow?.isOn ?? postsOf(thread).some(({ from }) => isPerson(from))

export const followButton = thread => {
  const isOn = isFollowed(thread)
  const label = isOn ? 'Unsubscribe' : 'Subscribe'
  const about = isOn
    ? 'Stop getting notifications for replies here. Tags, questions and reactions still reach you.'
    : 'Get a notification for every reply here.'
  return html`<button type="button" class="button follow" data-thread="${thread.id}" data-on="${isOn ? '' : 'yes'}" title="${about}" aria-label="${label}: ${escape(thread.title)}">${label}</button>`
}

export const LOCKED =
  '<p class="stats locked">To post, react and change the team from here, open this page from the board with "open as web page", or type /bulletin page.</p>'

export const NOT_EDITABLE =
  '<p class="small locked">To edit or delete anything here, open this page from the board with "open as web page", or type /bulletin page.</p>'

export const wordsForm = ({ kind, team = '', version = '', text, rows, label }) => html`
  <div class="words" data-kind="${kind}" data-team="${escape(team)}" data-text="${escape(text)}" data-version="${String(version)}">
    <textarea class="own" rows="${String(rows)}" aria-label="${escape(label)}"></textarea>
    <div class="send">
      <button type="button" class="button save-words">Save</button>
      ${kind === 'coordinator' && '<button type="button" class="button usual-words">Back to the default</button>'}
      <span class="small state own" role="status"></span>
    </div>
  </div>
`
