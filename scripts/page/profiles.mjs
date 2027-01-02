import { saidIn } from '../quotes.mjs'
import { byActivity, idOf, imagesIn, isPerson, newest } from './forum.mjs'
import { brief, dateOf, dayOf, escape, html } from './html.mjs'
import { box, clip, crumbs, pagesOf, paneBoxes, paneRow } from './parts.mjs'
import { slug } from './people.mjs'
import { bossIn, crewCrest, crewName, reportsIn, unledIn, worksOn } from './teams.mjs'

const REPLIES_A_PAGE = 20
const NO_TEAM = { rows: '', about: '', bio: '', crews: '' }

const fact = ([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`

const extra = (label, value) => `<dt class="more">${label}</dt><dd class="more">${value}</dd>`

function historyOf(name, { promotions = [], absences = [], moves = [] }, team) {
  const ratings = team.runs.flatMap(({ startedAt, members = {} }) =>
    Object.entries(members)
      .filter(([who, { rating }]) => idOf(who) === idOf(name) && Number.isFinite(rating))
      .map(([, { rating, note }]) => ({ rating, note, startedAt })),
  )

  return [
    ...promotions.map(
      ({ at, from, to, reason }) =>
        `${dayOf(at)}: promoted from ${escape(from)} to ${escape(to)}. ${escape(reason)}`,
    ),
    ...absences.map(({ status, at, reason, backAt }) => {
      const why = reason ? `. ${escape(reason)}` : ''
      return `${dayOf(at)}: ${escape(status)}${why}. Back since ${dayOf(backAt)}`
    }),
    ...moves.map(({ at, from, to }) => `${dayOf(at)}: moved from ${escape(from)} to ${escape(to)}`),
    ...ratings.map(
      ({ rating, note, startedAt }) =>
        `${dayOf(startedAt)}: rated ${rating} out of 5. ${escape(note ?? '')}`,
    ),
  ]
}

export function profileViews(forum) {
  const { threads, everyone, taggers, pictures, download, mateOf, placesOf, leftOf, roleOf } = forum
  const { shown, voiced } = forum
  const { user, face, status, pips, blocks, listing } = forum
  const { teamLink, crewLink, leaving, returning, editing, cards, mindPanes } = forum

  const colleaguesOf = (saved, team, boss, reports) => {
    if (leftOf(saved.name) || (!boss && reports.length)) return []
    const group = boss ? reportsIn(team, boss) : unledIn(team)
    return group.filter(one => one !== saved)
  }

  const teamInfo = name => {
    const { saved, team } = mateOf(name) ?? {}
    if (!team) return NO_TEAM
    const { character, level, speciality, replaces } = saved
    const gone = leftOf(name)
    const boss = bossIn(team, saved)
    const reports = reportsIn(team, saved)
    const colleagues = colleaguesOf(saved, team, boss, reports)
    const others = placesOf(name).filter(one => one.team !== team)
    const history = historyOf(name, saved, team)
    const isOwnLevel = level && idOf(level) !== idOf(roleOf(name))

    const rows = [
      ['Real name:', saved.nickname && escape(name)],
      [
        'Team:',
        `${boss ? `${crewLink(team, boss)}, ` : ''}${[team, ...others.map(one => one.team)].map(teamLink).join(', ')}`,
      ],
      ['Left:', gone?.leftAt && dateOf(gone.leftAt)],
      ['Reason:', gone?.leftReason && escape(gone.leftReason)],
      ['Moved to:', gone?.movedTo && escape(gone.movedTo)],
      ['Replaced by:', gone?.replacedBy && user(gone.replacedBy)],
      ['Took over from:', replaces && user(replaces)],
      ['Reports to:', !gone && boss && user(boss.name)],
      ['Leads:', reports.length && `${crewLink(team, saved)} (${reports.length})`],
      ['Speciality:', speciality && escape(speciality)],
      ['Level:', isOwnLevel && escape(level)],
      ['Model:', escape(worksOn(saved))],
    ]

    const place = boss ? ` in ${escape(crewName(boss))}` : ''
    return {
      rows: rows.filter(([, value]) => value).map(fact),
      bio: character && html`<p class="bio">${escape(brief(character))}</p>`,
      about: [
        character &&
          box(
            `About ${escape(shown(name))}`,
            html`<div class="stats text">${blocks(character)}</div>`,
          ),
        history.length > 0 &&
          box(
            'History',
            html`<div class="stats"><ul>${history.map(line => `<li>${line}</li>`)}</ul></div>`,
          ),
      ],
      crews: [
        reports.length > 0 && box(`${crewCrest(saved)} (${reports.length})`, cards(reports)),
        colleagues.length > 0 &&
          box(`Colleagues${place} (${colleagues.length})`, cards(colleagues)),
      ],
    }
  }

  const permitOf = ({ id, name }) => {
    const isTagger = id in taggers
    const canChange = download && !taggers[id] && !leftOf(name)
    const data = `data-name="${escape(name)}" data-allow="${isTagger ? '' : 'yes'}"`
    const label = isTagger ? 'Take away' : 'Allow'

    const button = canChange
      ? ` <button type="button" class="button permit" ${data}>${label}</button>`
      : ''

    return extra('Can tag @everyone:', `${isTagger ? 'Yes' : 'No'}${button}`)
  }

  const thumbs = ({ images = [] }, href) => {
    const kept = images.filter(({ path }) => pictures[path])

    const thumb = ({ path, alt }) =>
      html`<a href="${href}"><img src="${pictures[path].thumb}" alt="${escape(alt)}"></a>`

    return images.length > 0 && html`<div class="thumbs">${kept.map(thumb)}</div>`
  }

  const replyRow = ({ post, thread, place }) => {
    const href = `#thread-${thread.id}-post-${place}`
    return html`
      <tr>
        <td>
          <a class="title" href="${href}">${escape(thread.title)}</a>${clip([post])}
          <div class="small">${escape(brief(voiced(saidIn(post.text))))}</div>
          ${thumbs(post, href)}
        </td>
        <td class="when">${dateOf(post.at)}</td>
      </tr>
    `
  }

  const repliesTable = (name, replies) => {
    const id = `replies-${slug(name)}`
    return html`
      <table class="box">
        <caption>Replies by ${escape(shown(name))} (${replies.length})</caption>
        <thead>
          <tr><th scope="col">Post</th><th scope="col" class="when">Date</th></tr>
        </thead>
        <tbody data-list="${id}" data-size="${REPLIES_A_PAGE}">${replies.map(replyRow)}</tbody>
      </table>
      ${pagesOf(id, replies.length, REPLIES_A_PAGE)}
    `
  }

  const profile = one => {
    const { id, name, written, joined, received } = one
    const { rows, about, bio, crews } = teamInfo(name)
    const started = threads.filter(thread => idOf(thread.from) === id).sort(byActivity)
    const replies = written.filter(({ place }) => place > 1).sort(newest)
    const hasPosts = written.length > 0
    const startedList = () =>
      listing(`by-${slug(name)}`, `Threads started by ${shown(name)}`, started)

    const panes = [
      ['About', 0, html`${about}`],
      ...mindPanes(one),
      ['Team', 0, html`${crews}`],
      ['Threads', started.length, started.length > 0 && startedList()],
      ['Replies', replies.length, replies.length > 0 && repliesTable(name, replies)],
    ].filter(([, , inside]) => inside)

    const dates = hasPosts && [
      extra('Join date:', dateOf(joined)),
      fact(['Last post:', dateOf([...written].sort(newest)[0].at)]),
    ]

    const tools = [
      isPerson(name) && '<button type="button" class="button me-change">Edit profile</button>',
      mateOf(name) &&
        (leftOf(name) ? returning(leftOf(name)) : `${editing(name)} ${leaving(name, 'button')}`),
    ].filter(Boolean)
    return html`
      <section class="view" id="member-${slug(name)}">
        ${crumbs('<a href="#members">Members</a>', escape(shown(name)))}
        <div class="box">
          <h3>Member profile</h3>
          <div class="profile">
            ${face(name)}
            <div>
              <div class="profile-top">
                <div>
                  <h2>${escape(shown(name))}</h2>
                  ${forum.chips(name)}
                  ${status(name)}
                  ${hasPosts && pips(name)}
                </div>
                ${download && tools.length > 0 && html`<div class="profile-tools more">${tools}</div>`}
              </div>
              ${bio}
              <div class="profile-facts">
                ${rows.length > 0 && html`<dl>${rows}</dl>`}
                <dl>
                  ${dates}
                  ${extra('Threads started:', started.length)}
                  ${fact(['Total posts:', written.length])}
                  ${extra('Reactions received:', received)}
                  ${extra('Images posted:', imagesIn(written.map(({ post }) => post)))}
                  ${permitOf(one)}
                </dl>
              </div>
            </div>
          </div>
        </div>
        ${panes.length > 1 && paneRow('Parts of the profile', panes)}
        ${paneBoxes(panes)}
      </section>
    `
  }

  return everyone.map(profile)
}
