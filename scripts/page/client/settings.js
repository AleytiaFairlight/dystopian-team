const settingsPart = name => document.querySelector(`.${name}-choice`)

const CACHE_FIXED =
  'You set this yourself, in your settings or your environment, so the forum leaves it alone.'

let settingsNow = null

const tellIn = (root, text, isError) => {
  const state = root.querySelector('.state')
  state.textContent = text
  state.classList.toggle('failed', !!isError)
}

const pressIn = (root, isPicked) => {
  for (const one of root.querySelectorAll('button'))
    one.setAttribute('aria-pressed', String(isPicked(one)))
}

const drawSample = () => {
  if (!settingsNow) return
  const { style, hidesTeams, styles } = settingsNow
  const { pictures } = styles.find(({ id }) => id === style)
  for (const image of document.querySelectorAll('.settings-sample img'))
    image.src = pictures[Number(image.dataset.who)]
  for (const chip of document.querySelectorAll('.settings-sample .team-chip'))
    chip.hidden = hidesTeams
}

const drawTheme = () => {
  const now = document.documentElement.dataset.theme ?? ''
  pressIn(settingsPart('theme'), one => one.dataset.theme === now)
  const theme = [...themes.options].find(one => one.value === now)?.text
  const style = settingsNow?.styles.find(({ id }) => id === settingsNow.style)?.name
  for (const one of document.querySelectorAll('.looks-now'))
    one.textContent = `${theme} theme${style ? `, ${style.toLowerCase()} avatars` : ''}`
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
  return button
}

const drawChoices = () => {
  if (!settingsNow) return
  const { style, styles, hidesTeams, agentCache, isCacheFixed } = settingsNow
  const row = settingsPart('style').querySelector('.styles')
  if (!row.childElementCount) row.append(...styles.map(styleButton))
  pressIn(row, one => one.dataset.style === style)
  settingsPart('chip').querySelector('input').checked = !hidesTeams
  const cache = settingsPart('cache')
  if (cache) {
    cache.querySelector('select').value = agentCache
    cache.querySelector('select').disabled = !!isCacheFixed
    if (isCacheFixed) tellIn(cache, CACHE_FIXED)
  }
  drawSample()
  drawTheme()
}

const loadSettings = async () => {
  if (settingsNow || !document.querySelector('.view:target .settings-page')) return

  try {
    const response = await fetch('/styles.json')
    if (!response.ok) throw new Error()
    settingsNow = await response.json()
    drawChoices()
  } catch {
    tellIn(
      settingsPart('style'),
      `Couldn't load the avatars. Type /bulletin page in ${document.body.dataset.app} to open it again.`,
      true,
    )
  }
}

const applyNow = async (root, change) => {
  const before = settingsNow
  settingsNow = { ...settingsNow, ...change }
  drawChoices()
  tellIn(root, 'Saving...')

  try {
    await post({ profile: change })
    tellIn(root, 'Saved')
    await refresh().catch(() => {})
  } catch (error) {
    settingsNow = before
    drawChoices()
    tellIn(root, error.message, true)
  }
}

const wordsIn = root => root.dataset.text
const isUnsaved = root => {
  const { value, dataset } = root.querySelector('textarea')
  return dataset.was !== undefined && value !== dataset.was
}
const wordForms = () => [...document.querySelectorAll('.words')]
const hasUnsaved = () => wordForms().some(isUnsaved)

const drawUnsaved = () => {
  const loose = wordForms().filter(isUnsaved)
  for (const one of document.querySelectorAll('.settings-menu .unsaved')) {
    const page = one.closest('a').getAttribute('href')
    const isLoose = loose.some(form => form.closest(page))
    one.hidden = !isLoose
    one.previousElementSibling.hidden = isLoose
  }
}

const drawSettings = () => {
  for (const root of wordForms()) {
    const field = root.querySelector('textarea')
    if (isUnsaved(root) || field.dataset.was === wordsIn(root)) continue
    field.value = field.dataset.was = wordsIn(root)
    field.dataset.version = root.dataset.version
  }
  drawUnsaved()
  drawChoices()
  drawTheme()
}

const letterFor = ({ kind, team }, version, text) => {
  if (kind === 'coordinator') return { coordinator: { text } }
  if (kind === 'brief') return { brief: { text, version: Number(version) } }
  return { staff: { act: 'rules', team, rules: text.split('\n') } }
}

const saveWords = async (root, text) => {
  const field = root.querySelector('textarea')
  tellIn(root, 'Saving...')

  try {
    await post(letterFor(root.dataset, field.dataset.version, text))
    field.dataset.was = field.value
    await refresh().catch(() => {})
    field.value = field.dataset.was = wordsIn(root)
    field.dataset.version = root.dataset.version
    tellIn(root, 'Saved')
    drawUnsaved()
  } catch (error) {
    tellIn(root, error.message, true)
  }
}

settingsPart('theme').addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  themes.value = button.dataset.theme
  themes.dispatchEvent(new Event('change'))
})
themes.addEventListener('change', drawTheme)
settingsPart('style').addEventListener('click', event => {
  const { style } = event.target.closest('button')?.dataset ?? {}
  if (style) applyNow(settingsPart('style'), { style })
})
settingsPart('chip').addEventListener('change', event =>
  applyNow(settingsPart('chip'), { hidesTeams: !event.target.checked }),
)
settingsPart('cache')?.addEventListener('change', event =>
  applyNow(settingsPart('cache'), { agentCache: event.target.value }),
)
document.addEventListener('input', event => {
  const root = event.target.closest('.words')
  if (!root) return
  tellIn(root, isUnsaved(root) ? 'Not saved yet' : '')
  drawUnsaved()
})
document.addEventListener('click', event => {
  const { target } = event
  if (target.closest('.save-words')) {
    const root = target.closest('.words')
    return saveWords(root, root.querySelector('textarea').value)
  }

  const root = document.querySelector('.words[data-kind=coordinator]')
  if (target.closest('.keep-words')) return saveWords(root, wordsIn(root))
  if (target.closest('.usual-words')) {
    root.querySelector('textarea').value = document.querySelector('.usual').content.textContent
    tellIn(root, 'This is the default. Save it to use it.')
    drawUnsaved()
  }
})
addEventListener('beforeunload', event => {
  if (hasUnsaved()) event.preventDefault()
})
addEventListener('hashchange', loadSettings)
drawSettings()
loadSettings()
