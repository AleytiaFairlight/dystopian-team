import type { EngineInterface } from 'claude-code'

import { outcomeOf, quoted, runTeams, scriptCommand } from './scripts'
import type { Outcome } from './scripts'

const ACTS = ['hire', 'open', 'leave', 'rehire', 'edit', 'close', 'rename', 'nickname', 'rules']
const ONLY_LOOKS = ['nickname', 'gender', 'look']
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

type Changes = Omit<Job, 'name'> & {
  team?: string
  nickname?: string
  look?: Record<string, unknown>
}

export type Staff = {
  act: 'hire' | 'leave' | 'rehire' | 'edit' | 'close' | 'rename' | 'nickname' | 'rules'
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
  changes?: Changes
}

function detailsOf(staff: Staff) {
  const { act, how, reason, person, replacement, changes, lead, title, badge, rules } = staff
  if (act === 'nickname') return { nickname: title }
  if (act === 'rules') return { rules }
  if (act === 'rename') return { name: title, badge, lead, rules }
  if (act === 'hire') return person
  if (act === 'edit' || act === 'rehire') return changes ?? {}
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

async function tellGroup($: EngineInterface, { team, lead, rules = [] }: Staff): Promise<void> {
  const did = `changed the rules of the group ${lead} leads in the team "${team}"`
  const now = rules.filter(one => one.trim()).map(one => `- ${one.trim()}`)
  await $.prompt.submit({
    text: `The user ${did}, on the team page of the bulletin. They are for ${lead} and whoever reports to them, and win over the rules of the whole team:\n${now.join('\n') || 'The group has no rules of its own any more.'}\n${lead} can change them too. The forum shows them to each of those agents when they sign in. If any of them is working right now, tell them what changed. Leave the brief as it is, and carry on.`,
    consent: `The user ${did}`.slice(0, 4000),
  })
}

async function tellName($: EngineInterface, staff: Staff): Promise<void> {
  const { team, lead, title } = staff
  if (lead && staff.rules) await tellGroup($, staff)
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
    text: `The user ${did} in the settings of the bulletin. They are saved, and these count from now on:\n${now.join('\n') || 'The team has no rules of its own any more.'}\nIf the team is at work, put them in its brief, which tells everyone, and carry on.`,
    consent: `The user ${did} in the settings of the bulletin`,
  })
}

async function tellEdit($: EngineInterface, staff: Staff, saved: string): Promise<void> {
  const { team, name = '', changes = {} } = staff
  if (Object.keys(changes).every(one => ONLY_LOOKS.includes(one))) return
  const did = `changed ${name} on their page in the bulletin, in the team "${team}"`
  const isMoving = !!changes.team || changes.reportsTo !== undefined
  const parts = [
    `The user ${did}. The team file is already changed: ${saved}`,
    changes.speciality && `Their job is now: ${changes.speciality}`,
    changes.character && `Their personality is now: ${changes.character}`,
    `If ${name} is running, tell them in a short message what is different${isMoving ? ', and tell the leads it concerns who they report to now' : ''}. They keep the work they have, unless the change says otherwise.`,
    (changes.model || changes.effort !== undefined) &&
      "A new model or effort counts from the next time they start. Don't restart them for it.",
    'Update the brief of the team and any notes of your own that list them, and carry on with the rest of the work.',
  ]
  await $.prompt.submit({
    text: parts.filter(Boolean).join('\n'),
    consent: `The user ${did}`.slice(0, 4000),
  })
}

export async function tellStaff($: EngineInterface, staff: Staff, saved: string): Promise<void> {
  if (staff.act === 'nickname') return
  if (staff.act === 'rename') return tellName($, staff)
  if (staff.act === 'rules') return tellRules($, staff)
  if (staff.act === 'edit') return tellEdit($, staff, saved)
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
