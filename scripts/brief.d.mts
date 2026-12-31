export type Brief = {
  key?: string | undefined
  from: string
  text: string
  line?: number | undefined
}
export type BriefStep = Omit<Brief, 'text'> & { changes: string[] }
export type BriefNews = { isNew: boolean; steps: BriefStep[] }

export const MAX_BRIEF: number
export function changesIn(before: string, after: string): string[]
export function briefNews(given: { briefs: Brief[]; name: string; read: string }): BriefNews | null
export function briefLines(
  news: BriefNews,
  name: string,
  whoIs?: (step: BriefStep) => string,
): string[]
