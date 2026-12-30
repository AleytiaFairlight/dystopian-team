const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g
const MAY_HIDE = /\\[ubfr]|[\u007F-\u009F\u202A-\u202E\u2066-\u2069]/
const AS_WRITTEN = ['key', 'target']

export const clean = text => text.replace(/\r\n/g, '\n').replace(HIDDEN, '')

export const cleanAll = value => {
  if (typeof value === 'string') return clean(value)
  if (Array.isArray(value)) return value.map(cleanAll)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([name, one]) => [
      name,
      AS_WRITTEN.includes(name) ? one : cleanAll(one),
    ]),
  )
}

export const readClean = line => {
  const read = JSON.parse(line)
  return MAY_HIDE.test(line) ? cleanAll(read) : read
}
