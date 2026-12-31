const LONGEST = 300

export const withoutQuotes = text => text.replace(/^[ \t]*>.*$/gm, '')

const QUOTES = /(?:^@[^\n@]{1,60}[ \t]*\n(?:[ \t]*\n)?)?(?:^>.*(?:\n|$))+/gm

export const saidIn = text => text.replace(QUOTES, '').trim() || text

const shortened = text => {
  const line = text
    .replace(/`{3,}\w*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const start = line.slice(0, LONGEST + 1)
  return `${start.slice(0, Math.max(start.lastIndexOf(' '), LONGEST - 60)).trim()}...`
}

const quoted = text =>
  text
    .split('\n')
    .map(line => `> ${line}`.trimEnd())
    .join('\n')

export function quoteOf({ from, text }, place) {
  const said = saidIn(text).trim()
  const shown = said.length > LONGEST ? shortened(said) : said
  return `@${from}, message ${place}:\n\n${quoted(shown)}\n\n`
}
