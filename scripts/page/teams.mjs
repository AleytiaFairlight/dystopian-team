import { badgeChoices, crest, teamChip } from './badges.mjs'
import { idOf } from './forum.mjs'
import { capital, counted, dateOf, escape, html } from './html.mjs'
import { skillButtons, skillId } from './memory.mjs'
import { BOLT, BRAIN, box, crumbs, paneBoxes, paneRow, sendRow } from './parts.mjs'
import { slug } from './people.mjs'
import { relationsPane } from './relations.mjs'
import { postCount } from './threads.mjs'

export const bossIn = (team, one) =>
  team.members.find(other => other !== one && idOf(other.name) === idOf(one.reportsTo ?? ''))

export const reportsIn = (team, boss) => team.members.filter(one => bossIn(team, one) === boss)

export const unledIn = team =>
  team.members.filter(one => !bossIn(team, one) && !reportsIn(team, one).length)

export const worksOn = ({ model, effort }) =>
  [model && capital(model), effort && `${effort} effort`].filter(Boolean).join(', ')

function crewsIn(team) {
  const crews = team.members
    .map(boss => ({ boss, crew: reportsIn(team, boss) }))
    .filter(({ crew }) => crew.length)

  const others = unledIn(team)
  return others.length ? [...crews, { crew: others }] : crews
}

const crewId = (team, boss) => `team-${slug(team.name)}-${boss ? slug(boss.name) : 'others'}`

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
        <p class="small label-note" hidden>Only shown to you. Agents keep using the real name, and tagging the nickname reaches them.</p>
        ${badgeChoices()}
        ${sendRow('Save')}
      </div>
    </div>
  </dialog>
`

export function teamParts(forum) {
  const { download, taggers, mateOf, placesOf, leftOf, memberOf, roleOf, user, face, status } =
    forum
  const { skillsOf, linesSavedBy } = forum
  const teamOf = name => escape(mateOf(name).team.name)

  const crewLink = (team, boss) =>
    `<a href="#${crewId(team, boss)}">${boss ? crewCrest(boss) : crest(team.badge, team.name)}</a>`

  const homeOf = name => {
    const { team, saved } = mateOf(name) ?? {}
    if (!team) return ''
    if (leftOf(name)) return crest(team.badge, team.name)
    const isLead = reportsIn(team, saved).length > 0
    return crewLink(team, bossIn(team, saved) ?? (isLead ? saved : undefined))
  }

  const chipsIn = ({ team, saved }) => {
    const leads = [bossIn(team, saved), reportsIn(team, saved).length && saved]
    const own = leads.filter(boss => boss?.crew?.name || boss?.crew?.badge)
    return own.length
      ? own.map(boss => teamChip(boss.crew.badge, crewName(boss), crewId(team, boss)))
      : [teamChip(team.badge, team.name, 'teams')]
  }

  const chips = name => {
    const places = placesOf(name)
    const last = mateOf(name)?.team
    const teams = places.length
      ? places.flatMap(chipsIn)
      : [last && teamChip(last.badge, last.name, 'teams')]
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

  return { chips, crewName, crewLink, homeOf, leaving, returning, renaming, cards, formerTable }
}

export function teamsView(forum) {
  const { teams, download, awake, posted, inline, crewLink, cards, formerTable } = forum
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

  const summary = (team, crews) => {
    const run = team.runs.findLast(({ startedAt }) => startedAt === team.at)
    const countIn = names => team.members.filter(({ name }) => names.has(idOf(name))).length

    const skillCount = team.members.reduce((sum, { name }) => sum + skillsOf(name).length, 0)
    const withMemory = team.members.filter(({ name }) => linesSavedBy(name) > 0).length

    const links = crews
      .filter(({ boss }) => boss)
      .map(({ boss, crew }) => `${crewLink(team, boss)} (${crew.length})`)

    const hire = `<a class="button staff hire" href="#hire" data-team="${escape(team.name)}">Hire someone</a>`
    return html`
      <div class="stats">
        ${team.theme && html`<p>${escape(team.theme)}</p>`}
        ${run?.task && html`<p><b>Working on:</b> ${inline(run.task)}</p>`}
        <p>
          Members: <b>${team.members.length}</b> &nbsp; 
          ${download && html`Online: <b>${countIn(awake)}</b> &nbsp; `}
          Posted here: <b>${countIn(posted)}</b>
          ${download && html` &nbsp; With memory: <b>${withMemory}</b> &nbsp; `}
          ${download && html`Skills created: <b>${skillCount}</b>`}
        </p>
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
      <div class="box" id="${crewId(team, boss)}">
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
  `
}

export function membersView(forum) {
  const { teams, people, silent, isHere, leftOf, roleOf } = forum
  const { user, face, status, homeOf, formerTable, shown } = forum
  const waiting = silent.filter(isHere)
  const former = teams.flatMap(team => team.former).filter(({ name }) => leftOf(name))

  const nameAndRole = name => html`
    <td><div class="row">${face(name)}<b>${user(name)}</b>${status(name)}</div></td>
    <td>${escape(roleOf(name))}</td>
  `

  const memberRow = ({ name, written, received }) => html`
    <tr data-find="${escape(`${shown(name)} ${name} ${roleOf(name)}`)}">
      ${nameAndRole(name)}
      ${teams.length > 0 && html`<td class="when">${homeOf(name)}</td>`}
      <td class="number">${written.filter(({ place }) => place === 1).length}</td>
      <td class="number">${written.length}</td>
      <td class="number">${received}</td>
    </tr>
  `

  const waitingRow = ({ name }) => html`
    <tr data-find="${escape(`${shown(name)} ${name} ${roleOf(name)}`)}">
      ${nameAndRole(name)}
      <td class="when">${homeOf(name)}</td>
    </tr>
  `

  const waitingTable = html`
    <table class="box">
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
        <caption>Member list</caption>
        <thead>
          <tr>
            <th scope="col">Member</th>
            <th scope="col">Role</th>
            ${teams.length > 0 && '<th scope="col" class="when">Team</th>'}
            <th scope="col" class="number">Threads</th>
            <th scope="col" class="number">Posts</th>
            <th scope="col" class="number">Reactions</th>
          </tr>
        </thead>
        <tbody>${people.filter(isHere).map(memberRow)}</tbody>
      </table>
      ${waiting.length > 0 && waitingTable}
      ${formerTable(former)}
    </section>
  `
}
