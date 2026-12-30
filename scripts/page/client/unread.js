const READ = `bulletin-read-${board}`
const newThreads = document.querySelector('.new-threads')

const savedRead = () =>
  JSON.parse(localStorage.getItem(READ) || 'null') ?? { until: '', threads: {} }

let readUpTo = savedRead()

const saveRead = () => localStorage.setItem(READ, JSON.stringify(readUpTo))

const unreadPosts = () => {
  const { until, threads: read } = readUpTo
  const others = [...document.querySelectorAll('.post:not([data-own])')].map(node => ({
    node,
    thread: node.closest('.view').id,
  }))
  return Map.groupBy(
    others.filter(({ node, thread }) => {
      const { at } = node.dataset
      return at > until && at > (read[thread] ?? '')
    }),
    ({ thread }) => thread,
  )
}

const drawUnread = () => {
  const unread = unreadPosts()

  for (const one of document.querySelectorAll('[data-holds]')) {
    const inside = one.dataset.holds.split(' ').flatMap(id => unread.get(`thread-${id}`) ?? [])
    const badge = one.querySelector('.new-posts')
    one.classList.toggle('unread', inside.length > 0)
    one.dataset.unread = inside.length
    badge.hidden = !inside.length
    badge.textContent = `${inside.length} new`
    if (badge.nodeName === 'A' && inside.length) badge.href = `#${inside[0].node.id}`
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
    const { at } = [...view.querySelectorAll('.post')].findLast(one => !one.hidden).dataset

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
