const labelBox = document.querySelector('.crest-box')
const labelName = labelBox.querySelector('input')
const labelSave = labelBox.querySelector('.send button')
const labelState = labelBox.querySelector('.state')
const labelBadges = [...labelBox.querySelectorAll('.badges button')]

const labelTitle = labelBox.querySelector('h3 span')
const labelNote = labelBox.querySelector('.label-note')
const labelRow = labelBox.querySelector('.badges')

let labelled = null
let pickedBadge = ''

const tellLabel = (text, isError) => {
  labelState.textContent = text
  labelState.classList.toggle('failed', !!isError)
}

const pickBadge = badge => {
  pickedBadge = badge
  for (const one of labelBadges)
    one.setAttribute('aria-pressed', String(one.dataset.badge === badge))
}

const openLabel = button => {
  labelled = { badge: '', ...button.dataset }
  const { member } = labelled
  labelTitle.textContent = member ? `Nickname for ${member}` : 'Name and badge'
  labelNote.hidden = !member
  labelRow.hidden = !!member
  labelName.maxLength = member ? 24 : 40
  labelName.value = labelled.name
  labelName.placeholder = labelled.usual
  pickBadge(labelled.badge)
  tellLabel('')
  labelBox.showModal()
  labelName.focus()
}

const saveLabel = async () => {
  if (labelSave.disabled) return
  const { team, lead, member, name, badge } = labelled
  const title = labelName.value.trim()
  if (!title && !lead && !member) return tellLabel('The team needs a name.', true)
  const changes = {
    ...(title !== name && { title }),
    ...(pickedBadge !== badge && { badge: pickedBadge }),
  }
  if (!Object.keys(changes).length) return labelBox.close()
  labelSave.disabled = true
  tellLabel('Saving...')

  try {
    const staff = member
      ? { act: 'nickname', team, name: member, title }
      : { act: 'rename', team, ...(lead && { lead }), ...changes }
    const said = await post({ staff })
    await refresh().catch(() => {})
    labelBox.close()
    popup(said)
  } catch (error) {
    tellLabel(error.message, true)
  } finally {
    labelSave.disabled = false
  }
}

labelName.addEventListener('input', () => tellLabel(''))
labelName.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return
  event.preventDefault()
  saveLabel()
})
labelSave.addEventListener('click', saveLabel)
labelBox.addEventListener('click', event => {
  const one = event.target.closest('.badges button')
  if (one) return pickBadge(one.dataset.badge)
  if (event.target === labelBox || event.target.closest('.me-close')) labelBox.close()
})
document.addEventListener('click', event => {
  const button = event.target.closest('.label')
  if (button) openLabel(button)
})
