type Nicknames = Record<string, string>

export function withNicknames(text: string, nicknames: Nicknames): string
export function withRealNames(text: string, nicknames: Nicknames, members: string[]): string
