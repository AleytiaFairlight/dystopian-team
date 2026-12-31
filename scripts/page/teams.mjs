import { badgeChoices, crest, teamChip } from './badges.mjs'
import { idOf, isPerson } from './forum.mjs'
import { capital, counted, dateOf, escape, html } from './html.mjs'
import { skillButtons, skillId } from './memory.mjs'
import {
  BOLT,
  BRAIN,
  FUNNEL,
  ORDER,
  box,
  crumbs,
  listMenu,
  paneBoxes,
  paneRow,
  sendRow,
  wordsForm,
} from './parts.mjs'
import { slug } from './people.mjs'
import { relationsPane } from './relations.mjs'
import { postCount } from './threads.mjs'

export const bossIn = (team, one) =>
  team.members.find(other => other !== one && idOf(other.name) === idOf(one.reportsTo ?? ''))

export const reportsIn = (team, boss) => team.members.filter(one => bossIn(team, one) === boss)

export const unledIn = team =>
  team.members.filter(one => !bossIn(team, one) && !reportsIn(team, one).length)

export const worksOn = ({ model, effort }) =>
  [model && (/^[a-z]+$/.test(model) ? capital(model) : model), effort && `${effort} effort`]
    .filter(Boolean)
    .join(', ')

function crewsIn(team) {
  const crews = team.members
    .map(boss => ({ boss, crew: reportsIn(team, boss) }))
    .filter(({ crew }) => crew.length)

  const others = unledIn(team)
  return others.length ? [...crews, { crew: others }] : crews
}

export const teamId = team => `team-${slug(team.slug)}`

const crewId = (team, boss) => `group-${slug(team.slug)}-${slug(boss.name)}`

const usualName = boss => `${boss.nickname ?? boss.name}'s team`

export const crewName = boss => boss.crew?.name ?? usualName(boss)

export const crewCrest = boss => crest(boss.crew?.badge, crewName(boss))

const labelButton = (team, boss) => {
  const { name = '', badge = '' } = boss ? (boss.crew ?? {}) : team
  const data = `data-team="${escape(team.name)}" data-lead="${escape(boss?.name ?? '')}" data-name="${escape(name)}" data-badge="${escape(badge)}" data-usual="${escape(boss ? usualName(boss) : team.name)}"`
  return `<button type="button" class="button staff label" aria-haspopup="dialog" ${data}>Name and badge</button>`
}

export const labelDialog = () => html`
  <dialog class="box me-box crest-box" aria-labelledby="crest-title">
    <h3><span id="crest-title">Name and badge</span><button type="button" class="me-close" aria-label="Close">&times;</button></h3>
    <div class="answer">
      <div class="form">
        <label>Name<input type="text" maxlength="40" autocomplete="off"></label>
        <p class="small label-note" hidden>Agents keep using the real name.</p>
        ${badgeChoices()}
        ${sendRow('Save')}
      </div>
    </div>
  </dialog>
`

export function teamParts(forum) {
  const { download, taggers, mateOf, placesOf, leftOf, memberOf, roleOf, user, face, status } =
    forum
  const { skillsOf, linesSavedBy, hidesTeams } = forum
  const teamOf = name => escape(mateOf(name).team.name)

  const teamLink = team => `<a href="#${teamId(team)}">${crest(team.badge, team.name)}</a>`

  const crewLink = (team, boss) =>
    boss ? `<a href="#${crewId(team, boss)}">${crewCrest(boss)}</a>` : teamLink(team)

  const homeOf = name => {
    const { team, saved } = mateOf(name) ?? {}
    if (!team) return ''
    if (leftOf(name)) return crest(team.badge, team.name)
    const isLead = reportsIn(team, saved).length > 0
    return crewLink(team, bossIn(team, saved) ?? (isLead ? saved : undefined))
  }

  const namedIn = ({ team, saved }) =>
    [bossIn(team, saved), reportsIn(team, saved).length && saved].filter(
      boss => boss?.crew?.name || boss?.crew?.badge,
    )

  const chipsOf = name => {
    const last = mateOf(name)?.team
    const places = placesOf(name)
    const named = places.flatMap(place =>
      namedIn(place).map(boss =>
        teamChip(boss.crew.badge, crewName(boss), crewId(place.team, boss)),
      ),
    )
    const others = places.length
      ? places.filter(place => !namedIn(place).length).map(({ team }) => team)
      : [last].filter(Boolean)
    return [...named, ...others.map(team => teamChip(team.badge, team.name, teamId(team)))]
  }

  const chips = name => {
    const teams = hidesTeams ? [] : chipsOf(name)
    return html`<div class="chips">${teams}<span class="role" title="${escape(roleOf(name))}">${escape(roleOf(name))}</span></div>`
  }

  const leaving = (name, kind) => {
    if (!download || taggers[idOf(name)] === true) return ''
    const data = `data-name="${escape(name)}" data-team="${teamOf(name)}"`
    return `<a class="staff leave ${kind}" href="#leave" ${data}>Retire or fire</a>`
  }

  const returning = name => {
    if (!download) return ''
    const data = `data-name="${escape(name)}" data-team="${teamOf(name)}"`
    return `<button type="button" class="button staff back" ${data}>Bring back</button>`
  }

  const renaming = name => {
    const { team, saved } = mateOf(name) ?? {}
    if (!download || !team || leftOf(name)) return ''
    const data = `data-member="${escape(name)}" data-team="${teamOf(name)}" data-name="${escape(saved.nickname ?? '')}" data-usual="${escape(name)}"`
    return `<button type="button" class="button staff label" aria-haspopup="dialog" ${data}>Nickname</button>`
  }

  const mark = (href, icon, count, label) =>
    count > 0 &&
    `<a class="mark-of" href="#${href}" title="${label}" aria-label="${label}">${icon}${count}</a>`

  const marks = name => {
    const lines = linesSavedBy(name)
    const { length } = skillsOf(name)
    if (!lines && !length) return ''
    return html`
      <div class="marks">
        ${mark(`memory-${slug(name)}`, BRAIN, lines, `${counted(lines, 'line', 'lines')} in memory, from all sessions`)}
        ${mark(`skills-${slug(name)}`, BOLT, length, counted(length, 'skill', 'skills'))}
      </div>
    `
  }

  const cardFoot = (saved, leave) =>
    (saved || leave) &&
    html`<div class="card-foot${!saved && ' only-staff'}">${saved}${leave}</div>`

  const card = ({ name, speciality }, { isLead, isStaff }) => html`
    <li${isLead && ' class="lead"'}>
      ${face(name)}
      <div>
        <b>${user(name)}</b> ${status(name)}
        <div>${escape(roleOf(name))}</div>
        ${speciality && html`<div class="small">${escape(speciality)}</div>`}
        <div class="small">${postCount(memberOf(name))}</div>
      </div>
      ${cardFoot(marks(name), isStaff && leaving(name, 'small'))}
    </li>
  `

  const cards = (crew, { boss, isStaff } = {}) => html`
    <ul class="crew">
      ${boss && card(boss, { isLead: true, isStaff })}
      ${crew.map(one => card(one, { isStaff }))}
    </ul>
  `

  const formerRow = ({ name, status: how, leftReason, replacedBy, leftAt }) => html`
    <tr data-find="${escape(`${forum.shown(name)} ${name} ${roleOf(name)} ${how}`)}">
      <td>
        <div class="row">
          ${face(name)}
          <div><b>${user(name)}</b> ${status(name)}<div class="small">${escape(roleOf(name))}</div></div>
        </div>
      </td>
      <td>
        ${leftReason && `${escape(leftReason)}<br>`}
        ${replacedBy && `Replaced by ${user(replacedBy)}`}
      </td>
      <td class="when">${leftAt && dateOf(leftAt)}<br>${returning(name)}</td>
    </tr>
  `

  const formerTable = all =>
    all.length > 0 &&
    html`
      <table class="box">
        <caption>
          Former members<span>Retired or fired. Their posts stay on the forum</span>
        </caption>
        <thead>
          <tr>
            <th scope="col">Member</th>
            <th scope="col">Reason</th>
            <th scope="col" class="when">Left</th>
          </tr>
        </thead>
        <tbody>${all.map(formerRow)}</tbody>
      </table>
    `

  return {
    chips,
    crewName,
    teamLink,
    crewLink,
    homeOf,
    leaving,
    returning,
    renaming,
    cards,
    formerTable,
  }
}

export function teamsView(forum) {
  const { teams, download, awake, posted, inline, teamLink, crewLink, cards, formerTable } = forum
  const { everyone, user, face, status, skillsOf, linesSavedBy, shown } = forum
  if (!teams.length) return ''

  const opening = team => one => {
    const details = [
      worksOn(one),
      one.reportsTo && `reports to ${shown(one.reportsTo)}`,
      one.replaces && `replaces ${shown(one.replaces)}`,
    ]

    const data = `data-opening="${escape(one.id)}" data-team="${escape(team.name)}"`
    return html`
      <li>
        <div>
          <b>${escape(one.role)}</b>
          ${one.speciality && html`<div class="small">${escape(one.speciality)}</div>`}
          <div class="small">${escape(details.filter(Boolean).join(', '))}</div>
          <div class="small">Waiting for the coordinator to choose who</div>
          ${download && html`<button type="button" class="button staff close" ${data}>Take back</button>`}
        </div>
      </li>
    `
  }

  const openingsIn = team =>
    team.openings.length > 0 &&
    box(
      `Openings (${team.openings.length})`,
      html`<ul class="crew">${team.openings.map(opening(team))}</ul>`,
    )

  const counts = members => {
    const countIn = names => members.filter(({ name }) => names.has(idOf(name))).length
    const skillCount = members.reduce((sum, { name }) => sum + skillsOf(name).length, 0)
    const withMemory = members.filter(({ name }) => linesSavedBy(name) > 0).length

    return html`
      <p>
        Members: <b>${members.length}</b> &nbsp; 
        ${download && html`Online: <b>${countIn(awake)}</b> &nbsp; `}
        Posted here: <b>${countIn(posted)}</b>
        ${download && html` &nbsp; With memory: <b>${withMemory}</b> &nbsp; `}
        ${download && html`Skills created: <b>${skillCount}</b>`}
      </p>
    `
  }

  const summary = (team, crews) => {
    const run = team.runs.findLast(({ startedAt }) => startedAt === team.at)

    const links = crews
      .filter(({ boss }) => boss)
      .map(({ boss, crew }) => `${crewLink(team, boss)} (${crew.length})`)

    const hire = `<a class="button staff hire" href="#hire" data-team="${escape(team.name)}">Hire someone</a>`
    return html`
      <div class="stats">
        ${team.theme && html`<p>${escape(team.theme)}</p>`}
        ${run?.task && html`<p><b>Working on:</b> ${inline(run.task)}</p>`}
        ${counts(team.members)}
        ${crews.length > 1 && html`<p>${links.join(', ')}</p>`}
        ${download && html`<p>${hire} ${labelButton(team)}</p>`}
      </div>
    `
  }

  const teamBox = team => {
    const crews = crewsIn(team)

    const labelOf = boss => {
      if (boss) return crewCrest(boss)
      return crews.length > 1 ? 'Everyone else' : 'Members'
    }

    const crewBox = ({ boss, crew }) => html`
      <div class="box">
        <h3>${labelOf(boss)}</h3>
        ${download && boss && html`<div class="crew-tools staff">${labelButton(team, boss)}</div>`}
        ${cards(crew, { boss, isStaff: true })}
      </div>
    `

    return html`
      ${box(crest(team.badge, team.name), summary(team, crews))}
      ${openingsIn(team)}
      ${crews.map(crewBox)}
      ${formerTable(team.former)}
    `
  }

  const rulesBox = ({ name, rules = [] }) => html`
    <div class="box rules answer">
      <h3>Rules of this team</h3>
      <div class="setting wide">
        <div class="setting-about">
          <p>One rule per line. The coordinator puts them in the brief that every member reads, and they win over <a href="#settings-teams">how your teams are run</a>.</p>
          <p class="small">For this team only, on every board.</p>
        </div>
        ${wordsForm({ kind: 'rules', team: name, text: rules.join('\n'), rows: 6, label: 'Rules of this team' })}
      </div>
    </div>
  `

  const teamPage = team => html`
    <section class="view" id="${teamId(team)}">
      ${crumbs('<a href="#teams">Teams</a>', escape(team.name))}
      ${teamBox(team)}
      ${download && rulesBox(team)}
    </section>
  `

  const crewPage = (team, { boss, crew }) => {
    const about = html`
      <div class="stats">
        <p>Part of ${teamLink(team)}, led by ${user(boss.name)}</p>
        ${counts([boss, ...crew])}
        ${download && html`<p class="staff">${labelButton(team, boss)}</p>`}
      </div>
    `

    return html`
      <section class="view" id="${crewId(team, boss)}">
        ${crumbs('<a href="#teams">Teams</a>', teamLink(team), escape(crewName(boss)))}
        ${box(crewCrest(boss), about)}
        ${box('Members', cards(crew, { boss, isStaff: true }))}
      </section>
    `
  }

  const pagesOf = team => [
    teamPage(team),
    ...crewsIn(team)
      .filter(({ boss }) => boss)
      .map(one => crewPage(team, one)),
  ]

  const skillsByName = Object.groupBy(
    everyone.flatMap(({ name }) => skillsOf(name).map(skill => ({ owner: name, skill }))),
    ({ skill }) => skill.name,
  )
  const skillNames = Object.keys(skillsByName).sort()

  const ownerRow = ({ owner, skill }) => html`
    <div class="row">
      ${face(owner)}
      <div>
        <b>${user(owner)}</b> ${status(owner)}
        <div class="small"><a href="#${skillId(owner, skill)}">Read it</a></div>
      </div>
      ${skillButtons(owner, skill)}
    </div>
  `

  const skillRow = name => {
    const owned = skillsByName[name]
    const abouts = [...new Set(owned.map(({ skill }) => skill.about))]
    return html`
      <tr>
        <td>
          <b>${escape(name)}</b>
          ${abouts.map(about => html`<div class="small">${escape(about)}</div>`)}
        </td>
        <td class="owners">${owned.map(ownerRow)}</td>
      </tr>
    `
  }

  const skillsTable = () =>
    skillNames.length
      ? html`
          <table class="box">
            <caption>Skills (${skillNames.length})</caption>
            <thead>
              <tr><th scope="col">Skill</th><th scope="col">Members</th></tr>
            </thead>
            <tbody>${skillNames.map(skillRow)}</tbody>
          </table>
        `
      : box(
          'Skills',
          '<p class="stats">Nobody has created a skill yet. Members write their own when they find work they will do again.</p>',
        )

  const list = html`${teams.map(teamBox)}`
  const panes = [
    ['Team list', 0, list],
    ['Relationships', 0, relationsPane(forum, teams.flatMap(crewsIn))],
    ...(download ? [['Skills', skillNames.length, skillsTable()]] : []),
  ]

  return html`
    <section class="view" id="teams">
      ${crumbs('Teams')}
      ${paneRow('Parts of the teams page', panes)}
      ${paneBoxes(panes)}
    </section>
    ${teams.flatMap(pagesOf)}
  `
}

const filterMenu = () =>
  listMenu({
    kind: 'filter',
    label: 'Filter members',
    icon: FUNNEL,
    options: [
      ['', 'Everyone'],
      ['on', 'Online'],
      ['off', 'Offline'],
    ].map(
      ([value, text]) =>
        html`<button type="button" data-show="${value}" aria-pressed="${String(!value)}">${text}</button>`,
    ),
  })

const orderMenu = columns =>
  listMenu({
    kind: 'order',
    label: 'Order by',
    icon: ORDER,
    options: [
      '<button type="button" data-by="" aria-pressed="true">Usual order</button>',
      ...columns.map(
        ([label, kind]) =>
          html`<button type="button" data-by="${label}" aria-pressed="false">${label}<i>${kind === 'number' ? '9-0' : 'A-Z'}</i></button>`,
      ),
    ],
  })

export function membersView(forum) {
  const { teams, people, silent, isHere, leftOf, roleOf, awake, download } = forum
  const { user, face, status, homeOf, formerTable, shown } = forum
  const waiting = silent.filter(isHere)
  const former = teams.flatMap(team => team.former).filter(({ name }) => leftOf(name))

  const columns = [
    ['Member', ''],
    ['Role', ''],
    ...(teams.length > 0 ? [['Team', 'when']] : []),
    ['Threads', 'number'],
    ['Posts', 'number'],
    ['Reactions', 'number'],
  ]

  const presence = name =>
    download && ` data-online="${isPerson(name) || awake.has(idOf(name)) ? 'on' : 'off'}"`

  const nameAndRole = name => html`
    <td><div class="row">${face(name)}<b>${user(name)}</b>${status(name)}</div></td>
    <td>${escape(roleOf(name))}</td>
  `

  const memberRow = ({ name, written, received }, index) => html`
    <tr data-find="${escape(`${shown(name)} ${name} ${roleOf(name)}`)}" data-place="${String(index)}"${presence(name)}>
      ${nameAndRole(name)}
      ${teams.length > 0 && html`<td class="when">${homeOf(name)}</td>`}
      <td class="number">${written.filter(({ place }) => place === 1).length}</td>
      <td class="number">${written.length}</td>
      <td class="number">${received}</td>
    </tr>
  `

  const waitingRow = ({ name }) => html`
    <tr data-find="${escape(`${shown(name)} ${name} ${roleOf(name)}`)}"${presence(name)}>
      ${nameAndRole(name)}
      <td class="when">${homeOf(name)}</td>
    </tr>
  `

  const waitingTable = html`
    <table class="box quiet">
      <caption>
        No posts yet<span>In a saved team, but they haven't posted on this forum</span>
      </caption>
      <thead>
        <tr>
          <th scope="col">Member</th>
          <th scope="col">Role</th>
          <th scope="col" class="when">Team</th>
        </tr>
      </thead>
      <tbody>${waiting.map(waitingRow)}</tbody>
    </table>
  `

  return html`
    <section class="view" id="members">
      ${crumbs('Member list')}
      <table class="box here">
        <caption>
          <div class="list-bar">
            Member list
            ${download && filterMenu()}
            ${orderMenu(columns)}
          </div>
        </caption>
        <thead>
          <tr>
            ${columns.map(([label, kind]) => html`<th scope="col"${kind && ` class="${kind}"`}>${label}</th>`)}
          </tr>
        </thead>
        <tbody>${people.filter(isHere).map(memberRow)}</tbody>
        <tfoot hidden><tr><td colspan="${String(columns.length)}"></td></tr></tfoot>
      </table>
      ${waiting.length > 0 && waitingTable}
      ${formerTable(former)}
    </section>
  `
}
