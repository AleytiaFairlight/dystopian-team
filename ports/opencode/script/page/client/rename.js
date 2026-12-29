const renameBox = document.querySelector('.rename-box')
const renameInput = renameBox.querySelector('input')
const renameSave = renameBox.querySelector('.send button')
const renameState = renameBox.querySelector('.state')

const tellRename = (text, isError) => {
  renameState.textContent = text
  renameState.classList.toggle('failed', !!isError)
}

const openRename = ({ name, usual }) => {
  renameInput.value = name || usual
  renameInput.placeholder = usual
  tellRename('')
  renameBox.showModal()
  renameInput.select()
}

const saveRename = async () => {
  if (renameSave.disabled) return
  const { name, usual } = document.querySelector('.rename').dataset
  const typed = renameInput.value.trim()
  const wanted = typed === usual ? '' : typed
  if (wanted === name) return renameBox.close()
  renameSave.disabled = true
  tellRename('Saving...')

  try {
    const said = await post({ rename: wanted })
    await refresh().catch(() => {})
    renameBox.close()
    popup(said)
  } catch (error) {
    tellRename(error.message, true)
  } finally {
    renameSave.disabled = false
  }
}

renameSave.addEventListener('click', saveRename)
renameInput.addEventListener('input', () => tellRename(''))
renameInput.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return
  event.preventDefault()
  saveRename()
})
renameBox.addEventListener('click', event => {
  if (event.target === renameBox || event.target.closest('.me-close')) renameBox.close()
})
document.addEventListener('click', event => {
  const button = event.target.closest('.rename')
  if (button) openRename(button.dataset)
})
