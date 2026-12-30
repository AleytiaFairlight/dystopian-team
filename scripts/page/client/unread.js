const READ = `bulletin-read-${board}`
const newThreads = document.querySelector('.new-threads')

const savedRead = () =>
  JSON.parse(localStorage.getItem(READ) || 'null') ?? { until: '', threads: {} }

let readUpTo = savedRead()

const saveRead = () => localStorage.setItem(READ, JSON.stringify(readUpTo))

const unreadPosts = () => {
  const { until, threads: read } = readUpTo
  const threadOf = node => node.closest('.view').id
  const others = [...document.querySelectorAll('.post:not([data-own])')]
  return Map.groupBy(
    others.filter(node => {
      const { at } = node.dataset
      return at > until && at > (read[threadOf(node)] ?? '')
    }),
    threadOf,
  )
}

const drawUnread = () => {
  const unread = unreadPosts()

  for (const one of document.querySelectorAll('[data-holds]')) {
    const ids = one.dataset.holds.split(' ')
    const count = ids.reduce((sum, id) => sum + (unread.get(`thread-${id}`)?.length ?? 0), 0)
    one.classList.toggle('unread', count > 0)
    one.dataset.unread = count
  }

  newThreads.hidden = !unread.size
  newThreads.textContent = unread.size
  newThreads.title =
    unread.size === 1 ? '1 thread has new posts' : `${unread.size} threads have new posts`
  for (const one of document.querySelectorAll('.all-seen')) one.disabled = !unread.size
  drawThreads()
}

const noteRead = () => {
  const view = viewed()

  if (view?.matches('[data-section]') && document.visibilityState === 'visible') {
    const all = [...view.querySelectorAll('.post')]
    const shown = all.filter(one => !one.hidden)
    const isEnd = !all.at(-1).hidden
    const read = isEnd ? shown : shown.filter(one => !one.matches('.pinned'))
    const at = read
      .map(one => one.dataset.at)
      .sort()
      .at(-1)

    if (at > (readUpTo.threads[view.id] ?? '')) {
      readUpTo.threads[view.id] = at
      saveRead()
    }
  }

  drawUnread()
}

document.addEventListener('click', event => {
  if (event.target.closest('.all-seen')) {
    const newest = [...document.querySelectorAll('.post')]
      .map(one => one.dataset.at)
      .sort()
      .at(-1)
    readUpTo = { until: newest ?? '', threads: {} }
    saveRead()
    drawUnread()
  } else if (event.composedPath().some(one => one.matches?.('[data-section] .pager'))) noteRead()
})

addEventListener('storage', event => {
  if (event.key !== READ) return
  readUpTo = savedRead()
  drawUnread()
})
