const LONGEST_REPLY = 300
const MARKS = { B: '**', I: '*', S: '~~' }
const BLOCKS = 'p, h4, hr, ul, ol, .code, pre, blockquote, .quote, .quote-by, .grid, table'

const quoteShelf = live.querySelector('.quotes')
const quoteButton = document.querySelector('.quote-it')

const quoteLines = text =>
  text
    .split('\n')
    .map(line => `> ${line}`.trimEnd())
    .join('\n')

const headOf = (name, number) => `@${name}${number ? `, message ${number}:` : ''}\n\n`

const inlineIn = node => {
  if (node.nodeType !== 1) return node.nodeType === 3 ? node.data : ''
  if (node.matches('.to-thread')) return `#${node.getAttribute('href').slice(8)}`
  const inside = [...node.childNodes].map(inlineIn).join('')
  if (!inside.trim() || node.matches('.all')) return inside
  if (node.nodeName === 'CODE') return `\`${inside}\``
  if (node.matches('a[href^="http"]'))
    return /[[\]\n]/.test(inside) ? node.href : `[${inside}](${node.href})`
  const mark = MARKS[node.nodeName] ?? ''
  return mark + inside + mark
}

const listIn = list => {
  let number = list.nodeName === 'OL' ? list.start - 1 : null
  return [...list.children]
    .map(item => {
      if (number !== null) number = item.hasAttribute('value') ? item.value : number + 1
      const marker = number === null ? '- ' : `${number}. `
      return (
        marker +
        markdownIn(item)
          .trimEnd()
          .replaceAll('\n', `\n${' '.repeat(marker.length)}`)
      )
    })
    .join('\n')
}

const rowOf = cells => `| ${cells.join(' | ')} |`

const tableIn = table => {
  const cellsOf = row => [...row.children].map(cell => inlineIn(cell).replaceAll('|', '\\|').trim())
  const rows = [...table.querySelectorAll('tr')]
  const count = Math.max(...rows.map(row => row.children.length))
  const head = rows[0].querySelector('th') ? cellsOf(rows.shift()) : Array(count).fill('')
  return [
    rowOf(head),
    rowOf(Array(count).fill('---')),
    ...rows.map(row => rowOf(cellsOf(row))),
  ].join('\n')
}

const blockIn = node => {
  if (node.matches('.quote-by')) return ''
  if (node.matches('p.line')) return `${inlineIn(node)}\n`
  if (node.matches('h4')) return `### ${inlineIn(node)}\n\n`
  if (node.matches('hr')) return '---\n\n'
  if (node.matches('ul, ol')) return `${listIn(node)}\n\n`
  if (node.matches('.code')) return blockIn(node.querySelector('pre') ?? make('pre'))
  if (node.matches('pre')) return `\`\`\`\n${node.textContent}\n\`\`\`\n\n`
  if (node.matches('.grid, table')) return `${tableIn(node)}\n\n`
  if (node.matches('blockquote')) return `${quoteLines(markdownIn(node).trim())}\n\n`
  if (node.matches('.quote')) return headOf(node.dataset.name, node.dataset.post) + markdownIn(node)
  return `${inlineIn(node)}\n\n`
}

const markdownIn = root =>
  [...root.childNodes].reduce((all, node) => {
    if (node.nodeType !== 1 || !node.matches(BLOCKS)) return all + inlineIn(node)
    return `${all}${all && !all.endsWith('\n') ? '\n' : ''}${blockIn(node)}`
  }, '')

const plainIn = root => {
  for (const one of root.querySelectorAll('.to-thread')) one.replaceWith(inlineIn(one))
  for (const one of root.querySelectorAll('.code > b')) one.remove()
  for (const one of root.querySelectorAll('p, li, h4, pre, td, th')) one.append(' ')
  return root.textContent.replace(/\s+/g, ' ').trim()
}

const shortOf = text => {
  const start = text.slice(0, LONGEST_REPLY + 1)
  return `${start.slice(0, Math.max(start.lastIndexOf(' '), LONGEST_REPLY - 60)).trim()}...`
}

const wholeOf = article => {
  const text = article.querySelector('.said > .text')
  const body = text.cloneNode(true)
  for (const one of body.querySelectorAll('.quote, blockquote')) one.remove()
  const said = body.textContent.trim() ? body : text.cloneNode(true)
  const plain = plainIn(said.cloneNode(true))
  if (plain.length <= LONGEST_REPLY) return said
  const short = make('div')
  short.append(make('p', '', shortOf(plain)))
  return short
}

const partIn = (text, picked) => {
  const range = document.createRange()
  range.selectNodeContents(text)
  if (picked.compareBoundaryPoints(Range.START_TO_START, range) > 0)
    range.setStart(picked.startContainer, picked.startOffset)
  if (picked.compareBoundaryPoints(Range.END_TO_END, range) < 0)
    range.setEnd(picked.endContainer, picked.endOffset)
  if (!range.toString().trim()) return null

  let part = range.cloneContents()
  let node = range.commonAncestorContainer
  if (node.nodeType !== 1) node = node.parentNode

  for (; node !== text; node = node.parentNode) {
    const shell = node.cloneNode(false)
    if (node.matches('.quote')) shell.append(node.querySelector('.quote-by').cloneNode(true))
    shell.append(part)
    part = shell
  }

  const body = make('div')
  body.append(part)
  const from = range.startContainer
  const item = (from.nodeType === 1 ? from : from.parentNode).closest('ol > li')
  const list = body.querySelector('ol')

  if (item && list) {
    const before = [...item.parentNode.children].slice(
      0,
      [...item.parentNode.children].indexOf(item) + 1,
    )
    list.start = before.reduce(
      (number, one) => (one.hasAttribute('value') ? one.value : number + 1),
      item.parentNode.start - 1,
    )
    list.firstElementChild?.removeAttribute('value')
  }

  for (const one of body.querySelectorAll('p, li, h4, blockquote'))
    if (!one.textContent.trim()) one.remove()
  return body
}

const pickedParts = () => {
  const selection = getSelection()
  if (!selection.rangeCount || selection.isCollapsed) return []
  const range = selection.getRangeAt(0)
  return [...document.querySelectorAll('.post:has(.to) .said > .text')].flatMap(text => {
    const body = range.intersectsNode(text) && partIn(text, range)
    return body ? [{ article: text.closest('.post'), body }] : []
  })
}

let quotes = []

const quotesKey = () => `bulletin-quotes-${board}-${thread}`
const quotedText = () =>
  quotes.map(({ name, number, text }) => headOf(name, number) + quoteLines(text)).join('\n\n')

const drawQuotes = () => {
  quoteShelf.replaceChildren(
    ...quotes.map(one => {
      const card = make('div', 'quote')
      const by = make('div', 'quote-by')
      by.innerHTML = one.by
      const remove = make('button', 'quote-drop', '×')
      remove.type = 'button'
      remove.title = 'Remove this quote'
      remove.setAttribute('aria-label', `Remove the quote of ${one.name}`)
      remove.onclick = () => {
        quotes = quotes.filter(other => other !== one)
        keepQuotes()
        reply.area.focus({ preventScroll: true })
      }
      by.append(remove)
      const body = make('blockquote', 'text')
      body.innerHTML = one.body
      card.append(by, body)
      return card
    }),
  )
}

const keepQuotes = () => {
  if (quotes.length) sessionStorage.setItem(quotesKey(), JSON.stringify(quotes))
  else sessionStorage.removeItem(quotesKey())
  drawQuotes()
}

const clearQuotes = () => {
  quotes = []
  keepQuotes()
}

const loadQuotes = () => {
  quotes = JSON.parse(sessionStorage.getItem(quotesKey()) || '[]')
  drawQuotes()
}

const byLine = (article, number) => {
  const by = make('div')
  const words = make('span', '', 'Originally posted by ')
  const user = article.querySelector('.who .name .user').cloneNode(true)
  user.classList.add('tagged')
  user.prepend('@')
  user.prepend(article.querySelector('.who .face').cloneNode(true))
  words.append(user)
  const link = make('a', 'quote-from', `#${number}`)
  link.href = `#thread-${thread}-post-${number}`
  by.append(quoteButton.querySelector('svg').cloneNode(true), words, link)
  return by.innerHTML
}

const quote = (article, body, isWhole) => {
  const { name } = article.querySelector('.to').dataset
  const number = Number(/\d+$/.exec(article.id)[0])
  const text = markdownIn(body).trim()
  const isKnown = one => one.number === number && (one.text === text || (isWhole && one.isWhole))
  if (!text || quotes.some(isKnown)) return
  quotes.push({ name, number, text, isWhole, by: byLine(article, number), body: body.innerHTML })
}

const showReply = () => {
  keepQuotes()
  getSelection().removeAllRanges()
  quoteButton.hidden = true
  reply.area.dispatchEvent(new Event('input'))
  reply.area.scrollIntoView({ block: 'center' })
  reply.area.focus({ preventScroll: true })
}

const quotePicked = parts => {
  for (const { article, body } of parts) quote(article, body, false)
  showReply()
}

const replyTo = article => {
  const parts = pickedParts().filter(one => one.article === article)
  if (parts.length) return quotePicked(parts)
  quote(article, wholeOf(article), true)
  showReply()
}

let isPressed = false

const offerQuote = () => {
  if (isPressed || !secret || !viewed()?.id.startsWith('thread-') || !pickedParts().length)
    return void (quoteButton.hidden = true)
  quoteButton.hidden = false
  const rects = [...getSelection().getRangeAt(0).getClientRects()].filter(one => one.width)
  const isTouch = matchMedia('(pointer: coarse)').matches
  const first = rects[0]
  const last = rects.at(-1)
  if (!first) return void (quoteButton.hidden = true)
  const { offsetWidth: width, offsetHeight: height } = quoteButton
  const isBelow = isTouch || first.top < height + 60
  const top = isBelow ? last.bottom + (isTouch ? 14 : 8) : first.top - height - 8
  const middle = isBelow ? last.left + last.width / 2 : first.left + first.width / 2
  const left = Math.min(
    Math.max(middle - width / 2, 8),
    document.documentElement.clientWidth - width - 8,
  )
  quoteButton.style.top = `${top + scrollY}px`
  quoteButton.style.left = `${left + scrollX}px`
}

let offering = 0

const offerSoon = () => {
  clearTimeout(offering)
  offering = setTimeout(offerQuote, 120)
}

document.addEventListener('selectionchange', offerSoon)
document.addEventListener('pointerdown', event => {
  isPressed = event.pointerType === 'mouse' && !event.target.closest('.quote-it')
})
document.addEventListener('pointerup', () => {
  isPressed = false
  offerSoon()
})
document.addEventListener('mousedown', event => {
  if (event.target.closest('.quote-it, .post .to')) event.preventDefault()
})
quoteButton.addEventListener('click', () => quotePicked(pickedParts()))
