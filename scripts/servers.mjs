import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { newToken, readPhone, savePhone } from './phone.mjs'
import { SERVER, VERSION, isNewer } from './version.mjs'

const FOLDER = join(homedir(), '.claude', 'bulletins')
const WANTED = join(FOLDER, 'page.json')
const STARTING_TRIES = 50
const LEAVING_TRIES = 20

const portsFrom = first => Array.from({ length: 20 }, (_, index) => first + index)

export const PORTS = [...portsFrom(7337), ...portsFrom(7377)]
export const PHONE_PORTS = portsFrom(7357)

const pause = () => new Promise(done => setTimeout(done, 100))

export const isOutdated = () => {
  try {
    return isNewer(JSON.parse(readFileSync(WANTED, 'utf8')).version, VERSION)
  } catch {
    return false
  }
}

const askForOurs = () => {
  mkdirSync(FOLDER, { recursive: true, mode: 0o700 })
  writeFileSync(`${WANTED}.${process.pid}`, JSON.stringify({ version: VERSION }), { mode: 0o600 })
  renameSync(`${WANTED}.${process.pid}`, WANTED)
}

const answerOn = async (port, run) => {
  try {
    const health = `http://127.0.0.1:${port}/health${run ? `/${run}` : ''}`
    return await (await fetch(health, { signal: AbortSignal.timeout(500) })).text()
  } catch (error) {
    return error.cause?.code === 'ECONNREFUSED' ? null : ''
  }
}

const isServed = async (port, run) => {
  const args = [join(import.meta.dirname, 'serve.mjs'), String(port), ...(run ? [run] : [])]
  spawn(process.execPath, args, { detached: true, stdio: 'ignore', cwd: homedir() }).unref()

  for (let tries = 0; tries < STARTING_TRIES; tries++) {
    await pause()
    if ((await answerOn(port, run)) === SERVER) return true
  }

  return false
}

const versionIn = answer => /^bulletin-(\d[\w.-]*)$/.exec(answer ?? '')?.[1]

const isFreed = async port => {
  for (let tries = 0; tries < LEAVING_TRIES; tries++) {
    if ((await answerOn(port)) === null) return true
    await pause()
  }
  return false
}

export const serverPort = async ({ ports = PORTS, start = isServed, isUpdate = false } = {}) => {
  const answers = await Promise.all(ports.map(port => answerOn(port)))
  const found = ports.flatMap((port, index) => {
    const version = versionIn(answers[index])
    return version ? [{ port, version }] : []
  })
  const running = found.find(({ version }) => !isNewer(VERSION, version))
  if (running) return running.port
  if (isUpdate && !found.length) return null

  askForOurs()
  const left = await Promise.all(found.map(({ port }) => isFreed(port)))
  const freed = found.filter((_, index) => left[index]).map(({ port }) => port)
  const free = isUpdate ? [] : ports.filter((_, index) => answers[index] === null)
  for (const port of [...freed, ...free]) if (await start(port)) return port

  return null
}

export const phonePort = async board => {
  const { port: last, run: old, boards } = readPhone()
  const kept = board ? { ...boards, [board]: boards[board] ?? newToken() } : boards
  if (last && (await answerOn(last, old)) === SERVER) {
    savePhone({ port: last, run: old, boards: kept })
    return last
  }

  const run = newToken()
  savePhone({ port: last, run, boards: kept })
  for (let tries = 0; last && tries < LEAVING_TRIES && (await answerOn(last)) !== null; tries++)
    await pause()

  for (const port of new Set([last ?? PHONE_PORTS[0], ...PHONE_PORTS])) {
    if ((await answerOn(port)) !== null || !(await isServed(port, run))) continue
    savePhone({ port, run, boards: kept })
    return port
  }

  return null
}

export const updateServers = async () => {
  await serverPort({ isUpdate: true })
  const { port, run } = readPhone()
  const version = port && versionIn(await answerOn(port, run))
  if (version && isNewer(VERSION, version)) await phonePort()
}
