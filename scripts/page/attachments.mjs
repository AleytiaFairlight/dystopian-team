import { newest } from './forum.mjs'
import { dateOf, escape, html } from './html.mjs'
import { box, crumbs } from './parts.mjs'
import { fileLine } from './threads.mjs'

export function attachmentsView({ all, pictures, user }) {
  const shots = all
    .flatMap(({ post, thread, place }) =>
      (post.images ?? []).map(({ path, alt }, index) => ({
        at: post.at,
        from: post.from,
        title: thread.title,
        alt: escape(alt),
        thumb: pictures[path]?.thumb,
        href: `#thread-${thread.id}-post-${place}-image-${index + 1}`,
      })),
    )
    .filter(({ thumb }) => thumb)
    .sort(newest)

  const shot = ({ at, from, title, alt, thumb, href }) => html`
    <li>
      <a class="shot" href="${href}"><img src="${thumb}" alt="${alt}" title="${alt}" loading="lazy"></a>
      <a class="title" href="${href}">${escape(title)}</a>
      <div class="small">${user(from)}, ${dateOf(at)}</div>
    </li>
  `

  const files = all
    .flatMap(({ post, thread, place }) =>
      (post.files ?? []).map(file => ({ file, at: post.at, from: post.from, thread, place })),
    )
    .sort(newest)

  const fileRow = ({ file, at, from, thread, place }) => html`
    <tr>
      <td>
        <ul class="files">${fileLine(file)}</ul>
        <div class="small">
          <a href="#thread-${thread.id}-post-${place}">${escape(thread.title)}</a>, ${user(from)}, ${dateOf(at)}
        </div>
      </td>
    </tr>
  `

  const filesTable = html`
    <table class="box" id="all-files">
      <caption>Files (${files.length})</caption>
      <tbody>${files.map(fileRow)}</tbody>
    </table>
  `

  const gallery = shots.length
    ? html`<ul class="gallery">${shots.map(shot)}</ul>`
    : '<p class="stats">No images yet.</p>'

  return html`
    <section class="view" id="attachments">
      ${crumbs('Attachments')}
      ${files.length > 0 && filesTable}
      ${box(`Images (${shots.length})`, gallery)}
    </section>
  `
}
