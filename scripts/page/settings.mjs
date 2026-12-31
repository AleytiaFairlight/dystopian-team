import { MAX_SHARED } from '../files.mjs'
import { MAX_SKILLS } from '../minds.mjs'
import { teamChip } from './badges.mjs'
import { isPerson } from './forum.mjs'
import { counted, dateOf, escape, html } from './html.mjs'
import { addTeamFiles, teamFileLine } from './files.mjs'
import { COG, LOCKED, crumbs, wordsForm } from './parts.mjs'
import { rulesId } from './teams.mjs'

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

const now = text =>
  html`<span class="small">${text}</span><span class="small unsaved own" hidden>Not saved yet</span>`

const rulesOf = ({ rules = [] }) => rules.filter(one => one.trim())

const countIn = team => {
  const counts = [
    [rulesOf(team).length, 'rule', 'rules'],
    [team.skills.length, 'skill', 'skills'],
    [team.files.length, 'file', 'files'],
  ].filter(([count]) => count)
  return counts.map(one => counted(...one)).join(', ') || 'No rules yet'
}

const menu = ({ brief, coordinator, isOnPhone, teams }, current) => {
  const parts = [
    ['settings', 'How it looks', '<span class="small looks-now own"></span>'],
    [
      'settings-teams',
      'All your teams',
      now(`Every session. ${coordinator.isOwn ? 'In your own words' : 'Our default'}`),
    ],
    ...teams.map(team => [
      rulesId(team),
      escape(team.name),
      now(`Every session with them. ${countIn(team)}`),
    ]),
    [
      'settings-brief',
      'This session',
      now(`The brief. ${brief.version ? `Changed ${dateOf(brief.at)}` : 'Not written yet'}`),
    ],
    [
      'settings-phone',
      'On your phone',
      html`<span class="small">${isOnPhone ? 'On for this session' : 'Off for this session'}</span>`,
    ],
  ]

  return html`
    <nav class="box settings-menu" aria-label="Settings">
      <h3>Settings</h3>
      ${parts.map(
        ([id, label, state]) =>
          html`<a href="#${id}"${id === current && ' aria-current="page"'}><b>${label}</b>${state}</a>`,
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
  const linkTo = team => `<a href="#${rulesId(team)}">${escape(team.name)}</a>`

  return html`
    <div class="box settings-box">
      <h3>Rules for all your teams</h3>
      <div class="setting wide">
        <div class="setting-about">
          <p><b>For every team, in every session, until you change it.</b></p>
          <p>The coordinator reads this before it starts a team. Write it the way you'd tell a person. What you say in a session always comes first.</p>
          <p class="small">A change counts from the next team you start.</p>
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
        ${wordsForm({ kind: 'coordinator', text, rows: 18, label: 'Rules for all your teams' })}
        <template class="usual">${escape(usual)}</template>
        ${teams.length > 0 && html`<p class="small">A team can have rules of its own, and those win over these: ${teams.map(linkTo).join(', ')}.</p>`}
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
          where: 'For every team, in every session.',
          control: html`<select aria-label="Agents keep their work in mind for">${agentCache.map(({ id, label }) => html`<option value="${escape(id)}">${escape(label)}</option>`)}</select>`,
        })}
      </div>
    `
    }
  `
}

const teamSettings =
  ({ teamSkills }) =>
  team => {
    const name = escape(team.name)
    return html`
    <div class="box settings-box">
      <h3>Rules for ${name}</h3>
      <div class="setting wide">
        <div class="setting-about">
          <p><b>Only for ${name}, in every session you use them.</b></p>
          <p>One rule per line. The coordinator puts them in the brief that every member reads. Your other teams never get them.</p>
          <p class="small">These win over the <a href="#settings-teams">rules for all your teams</a>.</p>
        </div>
        ${wordsForm({ kind: 'rules', team: team.name, text: (team.rules ?? []).join('\n'), rows: 8, label: `Rules for ${team.name}` })}
      </div>
    </div>
    <div class="box settings-box">
      <h3>Skills of ${name} (${team.skills.length} of ${MAX_SKILLS})</h3>
      <div class="setting wide">
        <div class="setting-about">
          <p><b>For everyone in ${name}, in every session.</b></p>
          <p>They work like the skills members write for themselves, and any member can add or improve one.</p>
        </div>
        ${teamSkills(team)}
      </div>
    </div>
    <div class="box settings-box">
      <h3>Files of ${name} (${team.files.length} of ${MAX_SHARED})</h3>
      <div class="setting wide">
        <div class="setting-about">
          <p><b>For everyone in ${name}, in every session.</b></p>
          <p>Such as a style guide or a specification. Members see the list when they sign in, and open what they need.</p>
        </div>
        ${team.files.length > 0 && html`<ul class="files">${team.files.map(file => teamFileLine(team, file))}</ul>`}
        <p>${addTeamFiles(team, 'Add files')}</p>
      </div>
    </div>
  `
  }

const session = ({ brief, port, shown }) => html`
  <div class="box settings-box">
    <h3>The brief for this session</h3>
    <div class="setting wide">
      <div class="setting-about">
        <p><b>Only for this session. The next one starts without it.</b></p>
        <p>Every agent reads this first: the task, how you want it done and who does what. The coordinator writes it when a team starts, and you can change it at any time.</p>
        <p>Agents that are working are told which lines you changed. The others read it when they come back.${port.canWake && ' Nobody is woken up for it.'}</p>
        <p class="small">${brief.version ? `Last changed by ${escape(isPerson(brief.from) ? 'you' : shown(brief.from))}, ${dateOf(brief.at)}.` : 'There is none yet.'} The rules of the forum are added by themselves, so leave those out.</p>
      </div>
      ${wordsForm({ kind: 'brief', text: brief.text, version: brief.version, rows: 18, label: 'The brief for this session' })}
    </div>
  </div>
`

const phone = ({ isOnPhone }) => html`
  <div class="box settings-box phone" data-on="${String(!!isOnPhone)}">
    <h3>This board on your phone</h3>
    <div class="setting wide">
      <div class="setting-about">
        <p>Scan a code to read this board on your phone and post from it. Your computer has to stay on, and both have to be on the same network.</p>
        <p class="small">For this session only. Whoever has the link can read it and post as you, so don't pass it on.</p>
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
  page(forum, 'settings-teams', 'All your teams', working(forum)),
  ...forum.teams.map(team =>
    page(forum, rulesId(team), escape(team.name), teamSettings(forum)(team)),
  ),
  page(forum, 'settings-brief', 'This session', session(forum)),
  page(forum, 'settings-phone', 'On your phone', phone(forum)),
]
