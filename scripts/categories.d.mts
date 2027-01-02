import type { Category } from '../types'

type Change = {
  type?: string
  section?: string
  sections?: string[]
  about?: string
  parent?: string
  to?: string
}

export const ARCHIVE: string
export function isArchive(name: string): boolean
export function spelled(name: string): string
export function ownIn(categories: Category[]): Category[]
export function categoriesIn(events: Change[]): Category[]
export function homeAfter(name: string, event: Change): string
export function topsOf(categories: Category[], used: string[]): Category[]
