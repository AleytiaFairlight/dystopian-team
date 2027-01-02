import type { EngineInterface } from 'claude-code'

import { recordFrom } from '../../scripts/news.mjs'
import type { Seen } from '../../scripts/news.mjs'
import { readThreads } from '../state'
import { boardsFolder, currentBoard } from './files'

async function seenPath($: EngineInterface, name: string): Promise<string> {
  const board = await currentBoard($)
  return `${await boardsFolder($)}/seen/${board}/${encodeURIComponent(name.toLowerCase())}`
}

export async function readSeen($: EngineInterface, name: string): Promise<Seen | null> {
  const path = await seenPath($, name)
  if (!(await $.fs.exists(path))) return null
  return recordFrom(await $.fs.read(path), await firstKey($))
}

export async function takeMark($: EngineInterface, name: string): Promise<boolean> {
  const mark = `${await seenPath($, name)}.ran`
  if (!(await $.fs.exists(mark))) return false
  await $.fs.remove(mark)
  return true
}

export async function newSeen($: EngineInterface): Promise<Seen> {
  return recordFrom('', await firstKey($))
}

async function firstKey($: EngineInterface): Promise<string> {
  return (await readThreads($))[0]?.key ?? ''
}

export async function saveSeen($: EngineInterface, name: string, seen: Seen): Promise<void> {
  await $.fs.write(await seenPath($, name), JSON.stringify(seen))
}
