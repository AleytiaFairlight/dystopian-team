let presenceShown = ''
let orderedBy = ''
let isReversed = false

const NOBODY = { on: 'Nobody is online right now.', off: 'Nobody is offline right now.' }

const byText = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare

const columnOf = (list, label) =>
  [...list.tHead.rows[0].cells].findIndex(cell => cell.textContent.trim() === label)

const cellText = (row, column) => {
  const cell = row.cells[column]
  return (cell.querySelector('.row b') || cell).textContent.trim()
}

const inOrder = (rows, column) => {
  const usual = rows.sort((one, two) => one.dataset.place - two.dataset.place)
  if (column < 0) return usual
  const way = isReversed ? -1 : 1
  return usual.sort((one, two) => {
    const [first, second] = [cellText(one, column), cellText(two, column)]
    if (!first || !second) return !first - !second
    return way * byText(first, second)
  })
}

const drawMembers = () => {
  const list = document.querySelector('#members .here')
  const quiet = document.querySelector('#members .quiet')
  const body = list.tBodies[0]
  const column = columnOf(list, orderedBy)
  const isOut = row => !!presenceShown && row.dataset.online !== presenceShown

  const rows = inOrder([...body.rows], column)
  const sorted = [...rows.filter(row => !isOut(row)), ...rows.filter(isOut)]
  if (sorted.some((row, index) => row !== body.rows[index])) body.append(...sorted)
  for (const row of sorted) row.hidden = isOut(row)

  list.tFoot.hidden = sorted.some(row => !row.hidden)
  list.tFoot.rows[0].cells[0].textContent = NOBODY[presenceShown] || ''

  if (quiet) {
    const others = [...quiet.tBodies[0].rows]
    for (const row of others) row.hidden = isOut(row)
    quiet.hidden = others.every(row => row.hidden)
  }

  for (const cell of list.tHead.rows[0].cells) {
    if (cell.cellIndex === column)
      cell.setAttribute('aria-sort', isReversed ? 'descending' : 'ascending')
    else cell.removeAttribute('aria-sort')
  }

  for (const one of list.querySelectorAll('[data-show]'))
    one.setAttribute('aria-pressed', String(one.dataset.show === presenceShown))

  for (const one of list.querySelectorAll('[data-by]')) {
    const isChosen = one.dataset.by === (column < 0 ? '' : orderedBy)
    one.setAttribute('aria-pressed', String(isChosen))
    const way = one.querySelector('i')
    if (!way) continue
    const isNumber = list.tHead.rows[0].cells[columnOf(list, one.dataset.by)].matches('.number')
    const isDown = isChosen ? isReversed : isNumber
    way.textContent = isNumber ? (isDown ? '9-0' : '0-9') : isDown ? 'Z-A' : 'A-Z'
  }

  list.querySelector('[data-kind="filter"]')?.classList.toggle('used', !!presenceShown)
  list.querySelector('[data-kind="order"]').classList.toggle('used', column >= 0)
}

const orderBy = label => {
  const list = document.querySelector('#members .here')
  const cell = list.tHead.rows[0].cells[columnOf(list, label)]
  isReversed = label === orderedBy ? !isReversed : !!cell?.matches('.number')
  orderedBy = label
}

document.addEventListener('click', event => {
  const menu = event.target.closest('.list-menu')
  for (const one of document.querySelectorAll('.list-menu[open]'))
    if (one !== menu || event.target.closest('a')) one.open = false

  const button = menu && event.target.closest('button')
  if (!button || !menu.closest('#members')) return
  if (menu.dataset.kind === 'filter') presenceShown = button.dataset.show
  else orderBy(button.dataset.by)
  drawMembers()
})

document.addEventListener('keydown', event => {
  const menu = event.key === 'Escape' && document.querySelector('.list-menu[open]')
  if (!menu) return
  menu.open = false
  menu.querySelector('summary').focus()
})

drawMembers()
