const editBox = document.querySelector('.edit-box')
const editTitle = editBox.querySelector('label.edit-title')
const editName = editTitle.querySelector('input')
const editText = editBox.querySelector('textarea')
const editSave = editBox.querySelector('.send button')
const editState = editBox.querySelector('.state')

let editing = null

const tellEdit = (text, isError) => {
  editState.textContent = text
  editState.classList.toggle('failed', !!isError)
}

const openEdit = given => {
  editing = given
  editTitle.hidden = given.title === undefined
  editName.value = given.title ?? ''
  editText.value = given.text
  tellEdit('')
  editBox.showModal()
  editText.focus()
}

const saveEdit = async () => {
  if (editSave.disabled) return
  const { thread, post: number, version, text: before, title: called } = editing
  const text = editText.value.trim()
  const title = editName.value.trim()
  if (!text) return tellEdit('Write something first.', true)
  if (called !== undefined && !title) return tellEdit('A thread needs a title.', true)
  if (text === before && title === (called ?? '')) return editBox.close()
  editSave.disabled = true
  tellEdit('Saving...')

  try {
    const change = { thread, post: number, version, text, ...(title && { title }) }
    await post({ edit: change })
    await refresh().catch(() => {})
    editBox.close()
    popup('Saved the post.')
  } catch (error) {
    tellEdit(error.message, true)
  } finally {
    editSave.disabled = false
  }
}

const pinPost = async button => {
  const { thread, post: number, on } = button.dataset
  button.disabled = true

  try {
    const said = await post({ pin: { thread: Number(thread), post: Number(number), isOn: !!on } })
    await refresh().catch(() => {})
    popup(said)
  } catch (error) {
    popup(error.message, null, true)
  } finally {
    button.disabled = false
  }
}

const followThread = async button => {
  const { thread, on } = button.dataset
  button.disabled = true

  try {
    await post({ follow: { thread: Number(thread), isOn: !!on } })
    await refresh().catch(() => {})
    popup(
      on
        ? 'You get a notification for every reply here.'
        : 'No more notifications for replies there.',
    )
  } catch (error) {
    popup(error.message, null, true)
  } finally {
    button.disabled = false
  }
}

editSave.addEventListener('click', saveEdit)
editText.addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) saveEdit()
})
editBox.addEventListener('click', event => {
  if (event.target === editBox || event.target.closest('.me-close')) editBox.close()
})
document.addEventListener('click', event => {
  const edit = event.target.closest('[data-edit]')
  if (edit) return openEdit(JSON.parse(edit.dataset.edit))
  const pin = event.target.closest('.pin-it')
  if (pin) return pinPost(pin)
  const follow = event.target.closest('.follow')
  if (follow) followThread(follow)
})
