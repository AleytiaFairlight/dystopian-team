const board = location.pathname.slice(1)
const KEY = `bulletin-key-${board}`
const SEEN = `bulletin-seen-${board}`
const PER_PAGE = 20

const opened = new URLSearchParams(location.hash.slice(1))

if (opened.has('key')) {
  localStorage.setItem(KEY, opened.get('key'))
  const start = opened.has('phone')
    ? '#settings-phone'
    : opened.has('settings')
      ? '#settings-teams'
      : '#top'
  location.replace(start)
}

const secret = localStorage.getItem(KEY)
const live = document.querySelector('#answer')
const fresh = document.querySelector('#new')
const light = document.querySelector('.light')
const popups = document.querySelector('.popups')
const tab = document.querySelector('.alerts-tab')
const pager = document.querySelector('#alerts .pager')
const readAll = document.querySelector('.read-all')

document.body.classList.toggle('writable', !!secret)

const viewed = () => {
  const target = document.getElementById(location.hash.slice(1))
  return target && !document.body.classList.contains('searching') ? target.closest('.view') : null
}

const isSend = event =>
  event.key === 'Enter' && !event.isComposing && (event.shiftKey || event.metaKey || event.ctrlKey)

const popup = (text, href, isError) => {
  const one = make(href ? 'a' : 'div', isError ? 'popup failed' : 'popup', text)
  if (href) one.href = href
  one.onclick = () => one.remove()
  popups.append(one)
  setTimeout(() => one.remove(), 9000)
  while (popups.childElementCount > 4) popups.firstChild.remove()
}

const sign = async payload =>
  [...new Uint8Array(await hashOf(new TextEncoder().encode(`${secret}\n${payload}\n${secret}`)))]
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')

const post = async body => {
  const id = newId()
  const payload = JSON.stringify({ id, board, at: Date.now(), ...body })

  let response

  try {
    response = await fetch(`/${board}/reply`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, payload, signature: await sign(payload) }),
    })
  } catch {
    throw new Error("The forum isn't running. Open this page again from the board.")
  }

  const answer = await response.text()
  if (!response.ok) throw new Error(answer)
  return answer
}
