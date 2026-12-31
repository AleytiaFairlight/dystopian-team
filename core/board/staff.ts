import type { EngineInterface } from 'claude-code'

import { outcomeOf, quoted, runTeams, scriptCommand } from './scripts'
import type { Outcome } from './scripts'

const ACTS = ['hire', 'open', 'leave', 'rehire', 'close', 'rename', 'nickname', 'rules']
const UNCHANGED = 'The team was not changed.'

type Job = {
  name?: string
  role?: string
  model?: string
  effort?: string
  level?: string
  gender?: string
  reportsTo?: string
  speciality?: string
  character?: string
}

export type Staff = {
  act: 'hire' | 'leave' | 'rehire' | 'close' | 'rename' | 'nickname' | 'rules'
  team: string
  name?: string
  lead?: string
  title?: string
  badge?: string
  rules?: string[]
  opening?: string
  how?: string
  reason?: string
  person?: Job
  replacement?: Job
}

function detailsOf({ act, how, reason, person, replacement, lead, title, badge, rules }: Staff) {
  if (act === 'nickname') return { nickname: title }
  if (act === 'rules') return { rules }
  if (act === 'rename') return { name: title, badge, lead }
  if (act === 'hire') return person
  return act === 'leave' ? { how, reason, replacement } : {}
}

export async function saveStaff($: EngineInterface, staff: Staff): Promise<Outcome> {
  const { act, team, name = '', opening = '', person } = staff
  const hiring = person?.name ? 'hire' : 'open'
  const wanted = act === 'hire' ? hiring : act
  if (!ACTS.includes(wanted)) return { error: UNCHANGED }
  const isWhole = act === 'hire' || act === 'rename' || act === 'rules'
  const who = act === 'close' ? [opening] : isWhole ? [] : [name]
  const result = await runTeams($, [wanted, team, ...who], JSON.stringify(detailsOf(staff)))
  return outcomeOf(result, 300, UNCHANGED)
}

async function tellName($: EngineInterface, { team, lead, title }: Staff): Promise<void> {
  if (title === undefined) return
  const group = lead ? `the group ${lead} leads in the team "${team}"` : `the team "${team}"`
  const did = title ? `renamed ${group} to "${title}"` : `took the name off ${group}`
  await $.prompt.submit({
    text: `The user ${did} on the team page of the bulletin. The team file is already changed, and the old team name still works in commands. Use the new name from now on. Don't post about it, and carry on with the work.`,
    consent: `The user ${did} on the team page of the bulletin`,
  })
}

async function tellRules($: EngineInterface, { team, rules = [] }: Staff): Promise<void> {
  const did = `changed the rules of the team "${team}"`
  const now = rules.filter(one => one.trim()).map(one => `- ${one.trim()}`)
  await $.prompt.submit({
    text: `The user ${did} on its page in the bulletin. They are saved, and these count from now on:\n${now.join('\n') || 'The team has no rules of its own any more.'}\nIf the team is at work, put them in its brief, which tells everyone, and carry on.`,
    consent: `The user ${did} on its page in the bulletin`,
  })
}

export async function tellStaff($: EngineInterface, staff: Staff, saved: string): Promise<void> {
  if (staff.act === 'nickname') return
  if (staff.act === 'rename') return tellName($, staff)
  if (staff.act === 'rules') return tellRules($, staff)
  const { act, team, name = '', how, reason, person, replacement } = staff
  const isLeaving = act === 'leave'
  const job = act === 'hire' ? person : replacement
  const isOpen = !!job && !job.name
  const did = {
    hire: `hired ${person?.name || `a new ${person?.role}`}`,
    leave: `${how} ${name}`,
    rehire: `brought back ${name}`,
    close: 'took back an opening',
  }[act]
  const parts = [
    `The user ${did} on the team page of the bulletin, in the team "${team}". The team file is already changed: ${saved}`,
    isLeaving && reason && `Their reason: ${reason}`,
    isLeaving &&
      how === 'fired' &&
      `If ${name} is running, stop them now. Check what they left unfinished, uncommitted changes included, and give it to someone else.`,
    isLeaving &&
      how === 'retired' &&
      `If ${name} is running, let them finish the step they are on and hand over in the forum, then stop them.`,
    isLeaving && `Don't start ${name} again.`,
    isOpen &&
      `The user left the rest of the new member to you: choose a name, gender and character that fit the team's theme, and save them now with \`${scriptCommand($, 'teams')} hire ${quoted(team)}\` and {"opening": "<the id above>", "name": "", "gender": "", "character": ""} on stdin. The job, model and effort are the user's choice, so leave them as they are.`,
    (job || act === 'rehire') &&
      "Start them when there is work for them, on their saved model and effort, the way start-forum says, and add them to the brief of the team. If you can't choose that model by its name, add `Runs on: <the saved model>` to their first message, on a line of its own.",
    'Tell the team in the forum in a short post, and update any notes of your own that list the team. Carry on with the rest of the work.',
  ]
  const consent = `The user ${did} on the team page of the bulletin, team ${team}`
  await $.prompt.submit({ text: parts.filter(Boolean).join('\n'), consent: consent.slice(0, 4000) })
}
