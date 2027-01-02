import { sizeOf } from '../files.mjs'
import { dateOf, escape, html } from './html.mjs'

export const fileName = ({ name }) =>
  html`<b class="file-name" title="${escape(name)}">${escape(name)}</b>`

export const removeLink = (team, { name }) =>
  html`<button type="button" class="staff team-drop" data-team="${escape(team.name)}" data-name="${escape(name)}">Remove</button>`

export const addTeamFiles = (team, label) =>
  html`<button type="button" class="button staff team-add" data-team="${escape(team.name)}">${label}</button>`

export const fileLine = ({ name, size, href, isText }, more = {}) => html`
  <li class="file">
    <b>${escape(name)}</b>
    <span class="small">${sizeOf(size)}${more.note}</span>
    ${href && isText && html`<button type="button" class="button file-view" data-href="${href}" data-name="${escape(name)}">View</button>`}
    ${href && html`<a class="button" href="${href}" download="${escape(name)}">Download</a>`}
    ${more.button}
  </li>
`

export const teamFileLine = (team, file) =>
  fileLine(file, {
    note: `, added ${dateOf(file.at)}`,
    button: html`<button type="button" class="button staff team-drop" data-team="${escape(team.name)}" data-name="${escape(file.name)}">Remove</button>`,
  })
