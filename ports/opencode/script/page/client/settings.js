const settingsBox = document.querySelector('.settings-box')
const styleRow = settingsBox.querySelector('.styles')
const hideTeams = settingsBox.querySelector('.hide-teams')
const settingsSave = settingsBox.querySelector('.send button')
const settingsState = settingsBox.querySelector('.state')

let styleWorn = 'classic'

const tellSettings = (text, isError) => {
  settingsState.textContent = text
  settingsState.classList.toggle('failed', !!isError)
}

const wearStyle = id => {
  styleWorn = id
  for (const button of styleRow.children)
    button.setAttribute('aria-pressed', String(button.dataset.style === id))
}

const styleButton = ({ id, name, pictures }) => {
  const button = make('button')
  const faces = make('span')
  button.type = 'button'
  button.dataset.style = id
  faces.append(
    ...pictures.map(source => {
      const image = make('img')
      image.src = source
      image.alt = ''
      return image
    }),
  )
  button.append(faces, name)
  button.addEventListener('click', () => {
    tellSettings('')
    wearStyle(id)
  })
  return button
}

const openSettings = async () => {
  if (settingsBox.open) return
  tellSettings('')
  settingsSave.disabled = true
  settingsBox.showModal()

  try {
    const response = await fetch('/styles.json')
    if (!response.ok)
      throw new Error("Couldn't load the settings. Type /bulletin page in Claude to open it again.")
    const { style, hidesTeams, styles } = await response.json()
    styleRow.replaceChildren(...styles.map(styleButton))
    wearStyle(style)
    hideTeams.checked = hidesTeams
    settingsSave.disabled = false
  } catch (error) {
    tellSettings(error.message, true)
  }
}

settingsSave.addEventListener('click', async () => {
  settingsSave.disabled = true
  tellSettings('Saving...')

  try {
    await post({ profile: { style: styleWorn, hidesTeams: hideTeams.checked } })
    await refresh().catch(() => {})
    settingsBox.close()
    popup('Saved your settings.')
  } catch (error) {
    tellSettings(error.message, true)
  } finally {
    settingsSave.disabled = false
  }
})
hideTeams.addEventListener('change', () => tellSettings(''))
settingsBox.addEventListener('click', event => {
  if (event.target === settingsBox || event.target.closest('.me-close')) settingsBox.close()
})
document.addEventListener('click', event => {
  if (event.target.closest('.settings-open')) openSettings()
})
