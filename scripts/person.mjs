import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import {
  DRAWN_STYLES,
  FACE_STYLES,
  GENDERS,
  MIXED,
  lookFor,
  looksFor,
  pictureFace,
  problemWith,
  styleOf,
} from './faces.mjs'
import { cacheChoices, namesOfPorts } from './port.mjs'

const LONGEST_NAME = 24
const NAME = /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N} ._'-]*[\p{L}\p{M}\p{N}.])?$/u
const TAKEN = [...namesOfPorts(), 'everyone']
const HEADWEAR = ['cap', 'headphones', 'bandana', 'crown']
const PREVIEW_SCALE = 4
const STYLE_NAMES = {
  classic: 'Classic',
  fantasy: 'Fantasy',
  blocks: 'Blocks',
  handheld: 'Handheld',
  robots: 'Robots',
  cyberpunk: 'Cyberpunk',
  heroes: 'Tiny heroes',
  undead: 'Undead',
  critters: 'Critters',
  aliens: 'Aliens',
  terminal: 'Terminal',
  mixed: 'Mix and match',
}
const BEINGS = { robots: 'robot', critters: 'critter', aliens: 'alien' }

const pathIn = folder => join(folder, 'person.json')

const isAvatar = avatar =>
  GENDERS.includes(avatar?.gender) &&
  !!avatar.look &&
  !problemWith(avatar.look) &&
  (avatar.style === undefined || DRAWN_STYLES.includes(avatar.style))

const firstAvatar = () => {
  const seed = homedir()
  return looksFor(seed, 0)[[...seed].reduce((sum, one) => sum + one.codePointAt(0), 0) % 16]
}

const CACHES = cacheChoices.map(({ id }) => id)

export const isCacheFixed = folder => {
  try {
    return JSON.parse(readFileSync(join(folder, 'port.json'), 'utf8')).isCacheFixed === true
  } catch {
    return false
  }
}

export const personStamp = folder =>
  statSync(pathIn(folder), { throwIfNoEntry: false })?.mtimeMs ?? 0

export function readPerson(folder) {
  let saved = {}

  try {
    saved = JSON.parse(readFileSync(pathIn(folder), 'utf8')) ?? {}
  } catch {}

  return {
    name: typeof saved.name === 'string' ? saved.name : '',
    avatar: isAvatar(saved.avatar) ? saved.avatar : firstAvatar(),
    hasCrown: saved.hasCrown !== false,
    hidesTeams: saved.hidesTeams === true,
    agentCache: saved.agentCache === 'short' ? 'short' : 'hour',
    style: FACE_STYLES.includes(saved.style) ? saved.style : 'classic',
  }
}

export const styleWornBy = ({ avatar, style }) =>
  style === MIXED ? (avatar.style ?? styleOf('User', MIXED)) : style

export const wornBy = ({ avatar: { look }, hasCrown }) =>
  hasCrown
    ? { ...look, extras: [...look.extras.filter(one => !HEADWEAR.includes(one)), 'crown'] }
    : look

const nameFrom = (name, members) => {
  const said = name.replace(/\s+/g, ' ').trim()
  const wanted = said.toLowerCase() === 'user' ? '' : said
  if (wanted.length > LONGEST_NAME)
    throw new Error(`A nickname has at most ${LONGEST_NAME} characters.`)
  if (wanted && !NAME.test(wanted))
    throw new Error("A nickname has letters, numbers, spaces and . _ ' - in it.")
  if ([...TAKEN, ...members].some(one => one.toLowerCase() === wanted.toLowerCase()))
    throw new Error(`${wanted} is already somebody here. Pick another nickname.`)
  return wanted
}

export function savePerson(folder, changes, members) {
  const { name, avatar, hasCrown, hidesTeams, agentCache, style } = {
    ...readPerson(folder),
    ...changes,
  }
  const wanted = changes.name === undefined ? name : nameFrom(name, members)
  if (!FACE_STYLES.includes(style)) throw new Error('Pick one of the avatar styles.')
  if (!isAvatar(avatar)) throw new Error('Pick one of the avatars.')
  if (CACHES.length && !CACHES.includes(agentCache))
    throw new Error('Pick how long agents remember.')
  const path = pathIn(folder)
  const { gender, look, style: ownStyle } = avatar
  const kept = {
    name: wanted,
    avatar: { gender, look, style: ownStyle },
    hasCrown: hasCrown === true,
    hidesTeams: hidesTeams === true,
    agentCache,
    style,
  }
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  writeFileSync(`${path}.${process.pid}`, JSON.stringify(kept), { mode: 0o600 })
  renameSync(`${path}.${process.pid}`, path)
}

const labelOf = ({ hair, hairColor, beard, extras }, style) =>
  [
    BEINGS[style]
      ? `${hairColor} ${BEINGS[style]}`
      : hair === 'bald'
        ? 'bald'
        : `${hairColor} hair, ${hair}`,
    !BEINGS[style] && beard && (beard === 'full' ? 'full beard' : beard),
    ...extras,
  ]
    .filter(Boolean)
    .join(', ')

const drawn = (avatar, chosen) => {
  const style = styleWornBy({ avatar, style: chosen })
  const picture = hasCrown => {
    const look = wornBy({ avatar, hasCrown })
    const bytes = pictureFace('User', avatar.gender, look, style, PREVIEW_SCALE)
    return `data:image/png;base64,${bytes.toString('base64')}`
  }

  const { gender, look } = avatar
  return {
    gender,
    look,
    style: avatar.style,
    label: labelOf(look, style),
    plain: picture(false),
    crowned: picture(true),
  }
}

export function avatarsFor(folder, set) {
  const { name, avatar, hasCrown, style } = readPerson(folder)
  return {
    name,
    hasCrown,
    current: drawn(avatar, style),
    avatars: looksFor(homedir(), set).map((one, index) =>
      drawn(
        style === MIXED
          ? { ...one, style: DRAWN_STYLES[(set + index) % DRAWN_STYLES.length] }
          : one,
        style,
      ),
    ),
  }
}

export function faceFor(folder, { name, role, gender, look, shuffle }) {
  const fresh = lookFor(shuffle ? `${name} ${shuffle}` : name, gender, role)
  const kept = look ?? fresh
  const wanted = shuffle ? { ...fresh, clothes: kept.clothes } : kept
  const problem = problemWith(wanted)
  if (problem) throw new Error(problem)
  const bytes = pictureFace(name, gender, wanted, readPerson(folder).style)
  return { look: wanted, picture: `data:image/png;base64,${bytes.toString('base64')}` }
}

export function stylesFor(folder) {
  const person = readPerson(folder)
  const own = { gender: person.avatar.gender, look: wornBy(person) }
  const crowd = [own, ...looksFor(homedir(), 0).slice(0, 3)]
  const pictureOf =
    style =>
    ({ gender, look }, index) => {
      const bytes = pictureFace(
        index ? `Agent ${index}` : 'User',
        gender,
        look,
        index ? style : styleWornBy({ avatar: person.avatar, style }),
        PREVIEW_SCALE,
      )
      return `data:image/png;base64,${bytes.toString('base64')}`
    }

  return {
    style: person.style,
    hidesTeams: person.hidesTeams,
    agentCache: person.agentCache,
    caches: cacheChoices,
    isCacheFixed: isCacheFixed(folder),
    styles: FACE_STYLES.map(id => ({
      id,
      name: STYLE_NAMES[id],
      pictures: crowd.map(pictureOf(id)),
    })),
  }
}
