import { newest } from './forum.mjs'
import { dateOf, escape, html } from './html.mjs'
import { crumbs, pagesOf } from './parts.mjs'
import { addTeamFiles, fileName, removeLink } from './files.mjs'
import { sizeOf } from '../files.mjs'

const PAGE = 24
const KINDS = [
  ['', 'All'],
  ['image', 'Images'],
  ['file', 'Files'],
  ['team', 'Team files'],
]

const endingOf = name => /\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? 'file'

const paper = ({ name, head }) => html`
  <span class="paper">
    ${head?.trim() ? html`<span class="paper-text" aria-hidden="true">${escape(head)}</span>` : '<i></i><i></i><i></i><i></i>'}
    <b>${escape(endingOf(name))}</b>
  </span>
`

const cover = (file, label) => {
  const { name, href, isText } = file
  if (!href) return html`<span class="shot">${paper(file)}</span>`
  return isText
    ? html`<button type="button" class="shot file-view" data-href="${href}" data-name="${escape(name)}" aria-label="View ${escape(name)}">${label ?? paper(file)}</button>`
    : html`<a class="shot" href="${href}" download="${escape(name)}" aria-label="Download ${escape(name)}">${label ?? paper(file)}</a>`
}

const download = ({ name, href }) =>
  href && html`<a href="${href}" download="${escape(name)}">Download</a>`

export function attachmentsView({ all, pictures, user, teams, download: isLive }) {
  const threadLink = ({ thread, place }) =>
    html`<a href="#thread-${thread.id}-post-${place}">${escape(thread.title)}</a>`

  const imageTile = ({ thread, place, at, from, alt, thumb, index }) => {
    const href = `#thread-${thread.id}-post-${place}-image-${index + 1}`
    return html`
      <li data-kind="image">
        <a class="shot" href="${href}"><img src="${thumb}" alt="${escape(alt)}" title="${escape(alt)}" loading="lazy"></a>
        <a class="title" href="${href}">${escape(thread.title)}</a>
        <div class="small">${user(from)}, ${dateOf(at)}</div>
      </li>
    `
  }

  const keepButton = file =>
    isLive &&
    file.href &&
    teams
      .filter(team => !team.files.some(({ name }) => name === file.name))
      .map(
        team =>
          html`<button type="button" class="staff team-keep" data-team="${escape(team.name)}" data-href="${file.href}" title="Every session of ${escape(team.name)} gets a copy">Keep for ${escape(team.name)}</button>`,
      )

  const fileTile = one => html`
    <li data-kind="file">
      ${cover(one.file)}
      ${fileName(one.file)}
      <div class="small">${sizeOf(one.file.size)}, ${user(one.from)}, ${dateOf(one.at)}</div>
      <div class="small">${threadLink(one)}</div>
      <div class="small tile-tools">${download(one.file)}${keepButton(one.file)}</div>
    </li>
  `

  const teamTile = ({ file, team, at }) => {
    const thumb = pictures[file.path]?.thumb
    return html`
      <li data-kind="team">
        ${cover(file, thumb && html`<img src="${thumb}" alt="" loading="lazy">`)}
        ${fileName(file)}
        <div class="small">${sizeOf(file.size)}, ${dateOf(at)}</div>
        <div class="small"><span class="prefix">${escape(team.name)}</span></div>
        <div class="small tile-tools">${download(file)}${removeLink(team, file)}</div>
      </li>
    `
  }

  const images = all.flatMap(({ post, thread, place, at }) =>
    (post.images ?? []).flatMap(({ path, alt }, index) => {
      const thumb = pictures[path]?.thumb
      return thumb ? [{ kind: 'image', thread, place, at, from: post.from, alt, thumb, index }] : []
    }),
  )
  const files = all.flatMap(({ post, thread, place, at }) =>
    (post.files ?? []).map(file => ({ kind: 'file', file, at, from: post.from, thread, place })),
  )
  const shared = isLive
    ? teams.flatMap(team => team.files.map(file => ({ kind: 'team', file, team, at: file.at })))
    : []

  const TILES = { image: imageTile, file: fileTile, team: teamTile }
  const tiles = [...images, ...files, ...shared].sort(newest)
  const countOf = kind => tiles.filter(one => !kind || one.kind === kind).length
  const kinds = KINDS.filter(([kind]) => !kind || countOf(kind))

  const kindButton = ([kind, label]) => html`
    <button type="button" class="button" data-shown="${kind}" aria-pressed="${String(!kind)}">${label} (${countOf(kind)})</button>
  `

  return html`
    <section class="view" id="attachments">
      ${crumbs('Attachments')}
      <div class="read-row">
        <div class="kinds" role="group" aria-label="Kind of attachment">${kinds.map(kindButton)}</div>
        ${isLive && teams.length > 0 && html`<div class="kinds">${teams.map(team => addTeamFiles(team, `Add files for ${escape(team.name)}`))}</div>`}
      </div>
      <div class="box">
        <h3>Attachments</h3>
        ${
          tiles.length
            ? html`<ul class="gallery" data-list="attachments" data-size="${PAGE}">${tiles.map(one => TILES[one.kind](one))}</ul>`
            : '<p class="stats">Images and files show up here when somebody posts them.</p>'
        }
      </div>
      ${pagesOf('attachments', tiles.length, PAGE)}
    </section>
  `
}
