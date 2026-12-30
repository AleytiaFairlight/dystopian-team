const settingsBox = document.querySelector('.settings-box')
const styleRow = settingsBox.querySelector('.styles')
const hideTeams = settingsBox.querySelector('.hide-teams')
const settingsSave = settingsBox.querySelector('.send button')
const settingsState = settingsBox.querySelector('.state')

const cacheRow = settingsBox.querySelector('.cache-choice')
const cachePick = cacheRow.querySelector('select')
const cacheNote = cacheRow.querySelector('.cache-note')

const CACHE_NOTE =
  'How long waking a finished agent stays cheap. 1 hour costs a bit more per step and saves most when agents wait for each other. Agents that start from now on use it.'
const CACHE_FIXED =
  'You set this yourself, in your settings or your environment, so the forum leaves it alone.'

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

const showCache = ({ caches = [], agentCache, isCacheFixed }) => {
  cacheRow.hidden = caches.length < 2
  cachePick.replaceChildren(
    ...caches.map(({ id, label }) => {
      const one = make('option', '', label)
      one.value = id
      return one
    }),
  )
  cachePick.value = agentCache ?? ''
  cachePick.disabled = !!isCacheFixed
  cacheNote.textContent = isCacheFixed ? CACHE_FIXED : CACHE_NOTE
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
    const { style, hidesTeams, styles, ...cache } = await response.json()
    showCache(cache)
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
    await post({
      profile: {
        style: styleWorn,
        hidesTeams: hideTeams.checked,
        ...(cachePick.value && !cachePick.disabled && { agentCache: cachePick.value }),
      },
    })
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
cachePick.addEventListener('change', () => tellSettings(''))
settingsBox.addEventListener('click', event => {
  if (event.target === settingsBox || event.target.closest('.me-close')) settingsBox.close()
})
document.addEventListener('click', event => {
  if (event.target.closest('.settings-open')) openSettings()
})
