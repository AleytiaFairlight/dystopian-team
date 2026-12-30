const categoryView = document.querySelector('#category')
const categoryName = fieldOf(categoryView, 'name')
const categoryAbout = fieldOf(categoryView, 'about')
const categoryParent = fieldOf(categoryView, 'parent')
const categoryState = categoryView.querySelector('.state')

let isCreating = false

const tellCategory = (text, isError) => {
  categoryState.textContent = text
  categoryState.classList.toggle('failed', !!isError)
}

const createCategory = async () => {
  if (isCreating) return
  const name = categoryName.value.trim()
  if (!name) return tellCategory('Give the new category a name.', true)
  isCreating = true
  tellCategory('Saving...')

  try {
    const category = { name, about: categoryAbout.value.trim(), parent: categoryParent.value }
    const said = await post({ category })
    categoryName.value = categoryAbout.value = ''
    tellCategory('')
    await refresh().catch(() => {})
    popup(said)
    location.hash = '#top'
  } catch (error) {
    tellCategory(error.message, true)
  } finally {
    isCreating = false
  }
}

categoryView.querySelector('.send button').addEventListener('click', createCategory)
categoryView.addEventListener('input', () => {
  if (!isCreating) tellCategory('')
})
categoryView.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing || event.target.nodeName !== 'INPUT') return
  event.preventDefault()
  createCategory()
})

const shiftsIn = parent =>
  [...document.querySelectorAll('.shifts')].filter(one => one.dataset.parent === parent)

const nameIn = one => one.firstChild.dataset.name

let isShifting = false

const shiftCategory = async ({ name, step }, parent) => {
  if (isShifting) return
  const names = shiftsIn(parent).map(nameIn)
  const from = names.indexOf(name)
  const to = from + Number(step)
  if (from < 0 || to < 0 || to >= names.length) return
  names.splice(to, 0, ...names.splice(from, 1))
  isShifting = true

  try {
    await post({ order: names })
    await refresh().catch(() => {})
    const now = shiftsIn(parent).find(one => nameIn(one) === name)
    const button =
      now?.querySelector(`[data-step="${step}"]:not(:disabled)`) ??
      now?.querySelector('button:not(:disabled)')
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest' })
  } catch (error) {
    popup(error.message, null, true)
  } finally {
    isShifting = false
  }
}

const drawOrder = () => {
  const isOn = document.body.classList.contains('ordering')
  for (const mode of document.querySelectorAll('.order-mode')) {
    mode.setAttribute('aria-pressed', String(isOn))
    mode.querySelector('span').textContent = isOn ? 'Done' : 'Reorder'
  }
}

const moveBox = document.querySelector('.move-box')
const moveTo = moveBox.querySelector('select')
const moveSave = moveBox.querySelector('.send button')
const moveState = moveBox.querySelector('.state')

let moving = null

const openMove = view => {
  moving = view
  options(
    moveTo,
    [...places.options].filter(one => one.value).map(one => [one.value, one.textContent]),
    view.dataset.section,
  )
  moveState.textContent = ''
  moveBox.showModal()
  moveTo.focus()
}

const moveThread = async () => {
  const section = moveTo.value
  if (section === moving.dataset.section) return moveBox.close()
  moveSave.disabled = true
  moveState.classList.remove('failed')
  moveState.textContent = 'Moving...'

  try {
    await post({ move: { thread: Number(moving.id.slice(7)), section } })
    await refresh().catch(() => {})
    moveBox.close()
    popup(`Moved to ${section}.`)
  } catch (error) {
    moveState.textContent = error.message
    moveState.classList.add('failed')
  } finally {
    moveSave.disabled = false
  }
}

moveSave.addEventListener('click', moveThread)
moveBox.addEventListener('click', event => {
  if (event.target === moveBox || event.target.closest('.me-close')) moveBox.close()
})
document.addEventListener('click', event => {
  const mode = event.target.closest('.order-mode')
  if (mode) {
    document.body.classList.toggle('ordering')
    return drawOrder()
  }
  const button = event.target.closest('.shifts button')
  if (button) return void shiftCategory(button.dataset, button.parentNode.dataset.parent)
  const mover = event.target.closest('.bar .move')
  if (mover) return openMove(mover.closest('.view'))
  const opener = event.target.closest('a[href="#category"]')
  if (opener) categoryParent.value = opener.dataset.parent
})
