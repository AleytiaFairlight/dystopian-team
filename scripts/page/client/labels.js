const labelBox = document.querySelector('.crest-box')
const labelName = labelBox.querySelector('input')
const labelSave = labelBox.querySelector('.send button')
const labelRules = labelBox.querySelector('.crest-rules')
const labelState = labelBox.querySelector('.state')
const labelBadges = [...labelBox.querySelectorAll('.badges button')]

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
  labelName.value = labelled.name
  labelName.placeholder = labelled.usual
  labelRules.hidden = !labelled.lead
  labelBox.querySelector('#crest-title').textContent = button.title
  labelRules.querySelector('textarea').value = labelled.rules
  pickBadge(labelled.badge)
  tellLabel('')
  labelBox.showModal()
  labelName.focus()
}

const saveLabel = async () => {
  if (labelSave.disabled) return
  const { team, lead, name, badge, rules } = labelled
  const newRules = labelRules.querySelector('textarea').value.trim()
  const title = labelName.value.trim()
  if (!title && !lead) return tellLabel('The team needs a name.', true)
  const changes = {
    ...(title !== name && { title }),
    ...(pickedBadge !== badge && { badge: pickedBadge }),
    ...(lead && newRules !== rules && { rules: newRules.split('\n') }),
  }
  if (!Object.keys(changes).length) return labelBox.close()
  labelSave.disabled = true
  tellLabel('Saving...')

  try {
    const said = await post({
      staff: { act: 'rename', team, ...(lead && { lead }), ...changes },
    })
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
