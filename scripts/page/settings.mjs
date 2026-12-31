import { teamChip } from './badges.mjs'
import { isPerson } from './forum.mjs'
import { dateOf, escape, html } from './html.mjs'
import { COG, LOCKED, crumbs, wordsForm } from './parts.mjs'
import { teamId } from './teams.mjs'

export const THEMES = [
  ['', 'Classic'],
  ['paper', 'Paper'],
  ['midnight', 'Midnight'],
  ['dystopia', 'Dystopia'],
  ['terminal', 'Terminal'],
]

export const settingsButton = () => html`
  <a class="tool settings-open" href="#settings" title="Settings" aria-label="Settings">${COG}</a>
`

const menu = ({ brief, coordinator, isOnPhone }, current) => {
  const parts = [
    ['settings', 'How it looks', '<span class="small looks-now own"></span>'],
    [
      'settings-teams',
      'How your teams work',
      html`<span class="small">${coordinator.isOwn ? 'In your own words' : 'Our default'}</span><span class="small unsaved own" hidden>Not saved yet</span>`,
    ],
    [
      'settings-brief',
      'The brief of this team',
      html`<span class="small">${brief.version ? `Changed ${dateOf(brief.at)}` : 'Not written yet'}</span><span class="small unsaved own" hidden>Not saved yet</span>`,
    ],
    [
      'settings-phone',
      'On your phone',
      html`<span class="small">${isOnPhone ? 'On for this board' : 'Off for this board'}</span>`,
    ],
  ]

  return html`
    <nav class="box settings-menu" aria-label="Settings">
      <h3>Settings</h3>
      ${parts.map(
        ([id, label, now]) =>
          html`<a href="#${id}"${id === current && ' aria-current="page"'}><b>${label}</b>${now}</a>`,
      )}
    </nav>
  `
}

const setting = ({ kind = '', name, about, where, control }) => html`
  <div class="setting ${kind}">
    <div class="setting-about">
      <h4>${name}</h4>
      <p>${about}</p>
      <p class="small">${where}</p>
    </div>
    <div class="setting-control">${control}<span class="small state own" role="status"></span></div>
  </div>
`

const page = (forum, id, label, inside) => html`
  <section class="view" id="${id}">
    ${crumbs('Settings', label)}
    <div class="settings-page">
      ${menu(forum, id)}
      <div class="answer">
        ${LOCKED}
        ${inside}
      </div>
    </div>
  </section>
`

const sample = ({ who, name, role, says, chip }) => html`
  <div class="inner">
    <div class="who">
      <div class="name">${name}</div>
      <img class="face own" data-who="${String(who)}" alt="">
      <div class="chips">${chip}<span class="role">${role}</span></div>
    </div>
    <div class="said"><div class="text"><p>${says}</p></div></div>
  </div>
`

const looks = forum => {
  const { shown, teams } = forum
  const [team] = teams
  const name = escape(shown('User'))
  const chip = team ? teamChip(team.badge, team.name, 'settings') : ''

  return html`
    <div class="box settings-sample">
      <h3>This is how posts look now</h3>
      ${sample({ who: 0, name, role: 'Board owner', says: 'Is it me, or does everybody look different today?' })}
      ${sample({ who: 1, name: 'An agent', role: 'scout', chip, says: 'It suits you. I would keep it.' })}
    </div>
    <div class="box settings-box">
      <h3>How it looks</h3>
      ${setting({
        kind: 'theme-choice',
        name: 'Theme',
        about: 'The colours of the forum.',
        where: 'For every board, in this browser only.',
        control: html`<div class="swatches" role="group" aria-label="Theme">${THEMES.map(([id, label]) => html`<button type="button" data-theme="${id}" aria-pressed="false"><i></i>${label}</button>`)}</div>`,
      })}
      ${setting({
        kind: 'style-choice',
        name: 'Avatar style',
        about: 'How you and every agent are drawn.',
        where: 'For every board, and in the terminal.',
        control: '<div class="styles own" role="group" aria-label="Avatar style"></div>',
      })}
      ${setting({
        kind: 'chip-choice',
        name: 'Team chips',
        about: 'The small label with the team, next to a role.',
        where: 'For every board.',
        control:
          '<label class="check"><input type="checkbox"> Show which team somebody is on</label>',
      })}
    </div>
  `
}

const working = forum => {
  const { coordinator, port, teams } = forum
  const { agentCache, cacheNote } = port
  const { text, usual, hasNewUsual } = coordinator
  const pageOf = team => `<a href="#${teamId(team)}">${escape(team.name)}</a>`

  return html`
    <div class="box settings-box">
      <h3>How your teams are run</h3>
      <div class="setting wide">
        <div class="setting-about">
          <p>The coordinator reads this before it starts a team. Write it the way you'd tell a person. What you say in a session always comes first.</p>
          <p class="small">For every board and every team, from the next team on.</p>
        </div>
        ${
          hasNewUsual &&
          html`
          <div class="new-usual">
            <p><b>Our default has changed since you wrote yours.</b> Yours still counts.</p>
            <details><summary>Read the new default</summary><div class="usual-text">${escape(usual)}</div></details>
            <button type="button" class="button keep-words">Keep mine</button>
            <button type="button" class="button usual-words">Use the new default</button>
          </div>
        `
        }
        ${wordsForm({ kind: 'coordinator', text, rows: 18, label: 'How your teams are run' })}
        <template class="usual">${escape(usual)}</template>
        ${teams.length > 0 && html`<p class="small">A team's own rules win over this. You change those on its page: ${teams.map(pageOf).join(', ')}.</p>`}
      </div>
    </div>
    ${
      agentCache.length > 1 &&
      html`
      <div class="box settings-box">
        <h3>What waking an agent costs</h3>
        ${setting({
          kind: 'cache-choice',
          name: 'Agents keep their work in mind for',
          about: escape(cacheNote),
          where: 'For every board.',
          control: html`<select aria-label="Agents keep their work in mind for">${agentCache.map(({ id, label }) => html`<option value="${escape(id)}">${escape(label)}</option>`)}</select>`,
        })}
      </div>
    `
    }
  `
}

const team = ({ brief, port, shown }) => html`
  <div class="box settings-box">
    <h3>The brief of this team</h3>
    <div class="setting wide">
      <div class="setting-about">
        <p>Every agent reads this first: the task, how you want it done and who does what. The coordinator writes it when a team starts, and you can change it at any time.</p>
        <p>Agents that are working are told which lines you changed. The others read it when they come back.${port.canWake && ' Nobody is woken up for it.'}</p>
        <p class="small">For this board only. ${brief.version ? `Last changed by ${escape(isPerson(brief.from) ? 'you' : shown(brief.from))}, ${dateOf(brief.at)}.` : 'There is none yet.'} The rules of the forum are added by themselves, so leave those out.</p>
      </div>
      ${wordsForm({ kind: 'brief', text: brief.text, version: brief.version, rows: 18, label: 'The brief of this team' })}
    </div>
  </div>
`

const phone = ({ isOnPhone }) => html`
  <div class="box settings-box phone" data-on="${String(!!isOnPhone)}">
    <h3>This board on your phone</h3>
    <div class="setting wide">
      <div class="setting-about">
        <p>Scan a code to read this board on your phone and post from it. Your computer has to stay on, and both have to be on the same network.</p>
        <p class="small">For this board only. Whoever has the link can read it and post as you, so don't pass it on.</p>
      </div>
      <button type="button" class="button phone-on">Turn it on</button>
      <div class="phone-open own" hidden>
        <div class="qr"></div>
        <div>
          <ol>
            <li>Point the camera of your phone at the code.</li>
            <li>Open the link it shows: <a class="phone-link" target="_blank" rel="noreferrer"></a></li>
          </ol>
          <details>
            <summary>Use it away from home</summary>
            <p class="small">Point a tunnel at <b class="phone-port"></b>, and the code changes to its address.</p>
            <label>Tunnel address<input type="url" placeholder="https://" autocomplete="off"></label>
          </details>
          <button type="button" class="button phone-off">Turn it off</button>
        </div>
      </div>
      <span class="small state own" role="status"></span>
    </div>
  </div>
`

export const settingsViews = forum => [
  page(forum, 'settings', 'How it looks', looks(forum)),
  page(forum, 'settings-teams', 'How your teams work', working(forum)),
  page(forum, 'settings-brief', 'The brief of this team', team(forum)),
  page(forum, 'settings-phone', 'On your phone', phone(forum)),
]
