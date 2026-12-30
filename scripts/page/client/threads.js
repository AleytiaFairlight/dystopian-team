let threadsShown = ''
let threadsBy = 'active'
let areThreadsReversed = false

const isListed = ({ dataset }) => {
  if (!threadsShown) return true
  if (threadsShown === 'unread') return Number(dataset.unread) > 0
  return dataset.is.split(' ').includes(threadsShown)
}

const drawThreads = () => {
  const view = document.querySelector('#threads')
  const list = view.querySelector('table')
  const body = list.tBodies[0]
  const shows = [...view.querySelectorAll('[data-show]')]
  const orders = [...view.querySelectorAll('[data-by]')]
  const show = shows.find(one => one.dataset.show === threadsShown)
  const order = orders.find(one => one.dataset.by === threadsBy)
  const isUp = order.dataset.ways.startsWith('A') !== areThreadsReversed
  const way = isUp ? 1 : -1

  const rows = [...body.rows].sort(
    (one, two) =>
      way * byText(one.dataset[threadsBy] ?? '0', two.dataset[threadsBy] ?? '0') ||
      two.dataset.active.localeCompare(one.dataset.active),
  )
  if (rows.some((row, index) => row !== body.rows[index])) body.append(...rows)
  for (const row of rows) row.toggleAttribute('data-out', !isListed(row))
  list.tFoot.hidden = rows.some(isListed)

  for (const one of shows) one.setAttribute('aria-pressed', String(one === show))
  for (const one of orders) {
    const isChosen = one === order
    one.setAttribute('aria-pressed', String(isChosen))
    one.querySelector('i').textContent =
      one.dataset.ways.split('|')[Number(isChosen && areThreadsReversed)]
  }

  const how = [order.firstChild.data, order.querySelector('i').textContent].join(', ')
  view.querySelector('.how').textContent = threadsShown ? `${show.textContent}. ${how}` : how
  view.querySelector('[data-kind="filter"]').classList.toggle('used', !!threadsShown)
  view
    .querySelector('[data-kind="order"]')
    .classList.toggle('used', threadsBy !== 'active' || areThreadsReversed)
  paginate(view)
}

document.addEventListener('click', event => {
  const button = event.target.closest('#threads .list-menu button')
  if (!button) return
  const { show, by } = button.dataset
  if (by) {
    areThreadsReversed = by === threadsBy && !areThreadsReversed
    threadsBy = by
  } else threadsShown = show
  openPages.delete('threads')
  drawThreads()
})

drawThreads()
