import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { counted, dateOf, escape, html, show } from './html.mjs'
import { favicon, logo } from './logo.mjs'
import { meButton, meDialog } from './me.mjs'
import { BELL, DOWNLOAD, PENCIL, QUESTION } from './parts.mjs'
import {
  dropDialog,
  editDialog,
  fileDialog,
  levelsIn,
  moveDialog,
  quotePick,
  renameDialog,
} from './forms.mjs'
import { backDialog, mateDialog } from './mates.mjs'
import { THEMES, settingsButton } from './settings.mjs'
import { labelDialog } from './teams.mjs'
import { iconStyles } from './text.mjs'

const LIMITS = { five_hour: '5 hours', seven_day: 'Week' }
const LOW = 25
const read = name => readFileSync(join(import.meta.dirname, name), 'utf8')

const styles = () => ['style.css', 'themes.css'].map(read).join('\n')

const ALWAYS = ['theme', 'search', 'paging', 'relations', 'members', 'threads', 'attachments']

const LIVE = [
  'hash',
  'connection',
  'memes',
  'emojis',
  'files',
  'compose',
  'post',
  'quotes',
  'staff',
  'mates',
  'categories',
  'rename',
  'edits',
  'labels',
  'shouts',
  'memory',
  'shared',
  'questions',
  'alerts',
  'unread',
  'profile',
  'settings',
  'qr',
  'phone',
  'updates',
]

const scripts = isLive =>
  [...ALWAYS, ...(isLive ? LIVE : [])].map(name => read(join('client', `${name}.js`))).join('\n')

function limitLine({ kind, percentUsed, resetsAt }) {
  const isOver = resetsAt && Date.parse(resetsAt) < Date.now()
  const left = isOver ? 100 : Math.max(0, Math.floor(100 - percentUsed))
  const time = { weekday: 'short', hour: '2-digit', minute: '2-digit' }
  const when =
    resetsAt && !isOver ? `<span class="resets">, resets ${show(resetsAt, time)}</span>` : ''
  return `${LIMITS[kind]} <b${left <= LOW ? ' class="low"' : ''}>${left}%</b>${when}`
}

function usage(limits) {
  const lines = limits.filter(({ kind }) => LIMITS[kind]).map(limitLine)
  return lines.length > 0 && `<p class="usage">Usage left: ${lines.join(' &nbsp; ')}</p>`
}

function facesStyle({ everyone, faces, glances }) {
  const rule = (kind, id) => `.face-${kind}{--face:url(${faces[id]});--glance:url(${glances[id]})}`
  const drawn = [...everyone]
    .sort((one, two) => one.index - two.index)
    .map(({ id, index }) => rule(index, id))
  return [...drawn, rule('me', 'user')].join('\n')
}

const tools = forum => html`
  <div class="tools">
    <a class="tool alerts-tab" href="#alerts" title="Notifications" aria-label="Notifications">${BELL}<span class="alert-count"><b class="news" hidden></b><span class="waiting" hidden>${QUESTION}</span></span></a>
    ${settingsButton()}
    ${meButton(forum)}
  </div>
`

function header(forum) {
  const { title, name, usual, teams, threads, all, people, limits, download } = forum
  const counts = [
    counted(threads.length, 'thread', 'threads'),
    counted(all.length, 'post', 'posts'),
    counted(people.length, 'member', 'members'),
  ]
  const crews = teams.map(team => team.name).join(', ')

  return html`
    <header class="top">
      <div class="brand">
        ${logo()}
        <div class="board-name">
          <h1>${escape(title)}</h1>
          ${download && html`<button type="button" class="rename" data-name="${escape(name)}" data-usual="${escape(usual)}" title="Rename this board" aria-label="Rename this board" aria-haspopup="dialog">${PENCIL}</button>`}
          ${crews && crews !== title && html`<p class="crews">${escape(crews)}</p>`}
          <p>${download ? '<span class="light own" role="status">Connecting</span>' : 'Bulletin forum'}<span class="counts"> - ${counts.join(', ')}</span></p>
        </div>
        ${usage(limits)}
      </div>
      <div class="find">
        <input type="search" aria-label="Search posts, threads and members" placeholder="Posts, threads, members, #12">
      </div>
      ${download && html`<a class="save" href="${escape(download)}" title="Download a copy" aria-label="Download a copy">${DOWNLOAD}<span>Download a copy</span></a>`}
      ${download && tools(forum)}
    </header>
  `
}

function tabs({ teams, download }) {
  return html`
    <nav class="tabs" aria-label="Main">
      <a href="#top">Forum</a>
      <a href="#threads">Threads${download && '<b class="new-threads" hidden></b>'}</a>
      ${teams.length > 0 && '<a href="#teams">Teams</a>'}
      ${download && '<a href="#memory">Memory</a>'}
      <a href="#attachments">Attachments</a>
    </nav>
  `
}

export function searchResults() {
  const table = name => html`
    <table class="box" id="found-${name.toLowerCase()}" data-name="${name}" hidden>
      <caption></caption>
      <tbody></tbody>
    </table>
  `

  return html`
    <section class="view" id="found" aria-live="polite">
      <h2></h2>
      <p class="small note"></p>
      ${['Members', 'Threads', 'Posts'].map(table)}
    </section>
  `
}

function footer({ madeAt, download }) {
  const when = dateOf(madeAt)
  const text = download
    ? `Live from the bulletin, updated ${when}.`
    : `Copy saved on ${when}. It doesn't update.`
  const option = ([value, label]) => html`<option value="${value}">${label}</option>`
  return html`
    <footer class="foot">
      <span>
        ${text}
      </span>
      <label class="themes own">Theme <select id="theme">${THEMES.map(option)}</select></label>
    </footer>
  `
}

export function layout(forum, { views, answer }) {
  const { title, version, download, port } = forum

  const parts = [
    '<!DOCTYPE html>',
    `<html lang="en"${download ? ` data-version="${escape(version)}"` : ''}><head><meta charset="utf-8">`,
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${escape(title)} - Bulletin forum</title><link rel="icon" href="${favicon()}">`,
    `<script>${read(join('client', 'head.js'))}</script>`,
    `<style>${styles()}\n.to-thread::before{background:url(${favicon()}) center/contain no-repeat}</style><style id="faces">${facesStyle(forum)}
${iconStyles(forum.icons).join('\n')}</style></head>`,
    `<body id="page"${download ? ` data-app="${escape(port.name)}"` : ''}><div class="board">${header(forum)}${tabs(forum)}`,
    `<main>${views.join('\n')}</main>`,
    answer,
    `${footer(forum)}</div>`,
    download ? meDialog() : '',
    download ? labelDialog() : '',
    download ? moveDialog() : '',
    download ? dropDialog() : '',
    download ? quotePick() : '',
    download ? renameDialog() : '',
    download ? editDialog() : '',
    download ? fileDialog() : '',
    download ? mateDialog({ levels: levelsIn(forum), efforts: port.efforts }) : '',
    download ? backDialog() : '',
    download ? '<div class="popups" role="status"></div>' : '',
    `<script>${scripts(!!download)}</script></body></html>`,
  ]

  return `${parts.join('\n')}\n`
}
