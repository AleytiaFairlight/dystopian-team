const mateBox = document.querySelector('.mate-box')
const mateSave = mateBox.querySelector('.send button')
const mateState = mateBox.querySelector('.state')
const mateUndo = mateBox.querySelector('.mate-undo')
const mateShuffle = mateBox.querySelector('.mate-shuffle')
const mateWords = [
  'role',
  'speciality',
  'model',
  'effort',
  'level',
  'reportsTo',
  'nickname',
  'character',
]
const mateField = name => fieldOf(mateBox, name)
const mateParts = part => [...mateBox.querySelectorAll(`[data-part=${part}]`)]

let mate = null
let mateLook = null
let mateTurn = 0

const mateTell = (text, isError) => {
  mateState.textContent = text
  mateState.classList.toggle('failed', !!isError)
}

const isBelow = (team, name, boss, seen = []) => {
  const next = team.members.find(one => one.name === boss)?.reportsTo
  if (!next || seen.includes(next)) return false
  return next === name || isBelow(team, name, next, [...seen, next])
}

const placesFor = (teams, team, name) =>
  teams
    .filter(one => one.name === team || !one.members.some(other => other.name === name))
    .map(one => [one.name, one.name])

const mateNow = () => ({
  ...Object.fromEntries(mateWords.map(name => [name, mateField(name).value.trim()])),
  team: mateField('team').value,
  gender: mateField('gender').value,
  look: JSON.stringify(mateLook),
})

const mateChanges = () => {
  if (!mate?.was) return {}
  const now = mateNow()
  const changes = Object.fromEntries(
    Object.entries(now).filter(([name, value]) => value !== mate.was[name]),
  )
  if (changes.team) changes.reportsTo = now.reportsTo
  if (changes.look) changes.look = { ...mateLook, beard: mateLook.beard ?? null }
  return changes
}

const drawMateTeam = wanted => {
  const team = teamsNow().find(one => one.name === mateField('team').value)
  if (!team) return
  const below = team.members
    .map(one => one.name)
    .filter(name => name === mate.name || isBelow(team, mate.name, name))
  drawWork(mateBox, team, { reportsTo: wanted }, below)
  mateBox.querySelector('.mate-moving').hidden = team.name === mate.team
}

const drawMate = () => {
  const changes = mateChanges()
  mateBox.querySelector('.me-name').textContent = mateField('nickname').value.trim() || mate.name
  mateBox.querySelector('.mate-role').textContent = mateField('role').value
  mateUndo.hidden = !('look' in changes || 'gender' in changes)
  mateSave.disabled = !Object.keys(changes).length
}

const drawParts = () => {
  for (const input of mateBox.querySelectorAll('[data-part]')) {
    const value = mateLook[input.dataset.part]
    if (input.type === 'radio') input.checked = input.value === String(value)
    else if (input.type === 'checkbox') input.checked = value.includes(input.value)
    else input.value = value ?? ''
  }
}

const askFace = async ({ look = mateLook, shuffle } = {}) => {
  const turn = ++mateTurn
  const wanted = new URLSearchParams({
    name: mate.name,
    role: mateField('role').value,
    gender: mateField('gender').value,
    ...(look && { look: JSON.stringify(look) }),
    ...(shuffle && { shuffle }),
  })
  const response = await fetch(`/face.json?${wanted}`)
  if (!response.ok) throw new Error("Couldn't draw the avatar. Nothing was changed.")
  const drawn = await response.json()
  if (turn !== mateTurn) return
  mateLook = drawn.look
  mateBox.querySelector('.me-face').src = drawn.picture
  drawParts()
}

const newFace = async given => {
  mateTell('')
  try {
    await askFace(given)
    drawMate()
  } catch (error) {
    mateTell(error.message, true)
  }
}

const showMateTab = wanted => {
  for (const one of mateBox.querySelectorAll('[data-tab]'))
    one.setAttribute('aria-pressed', String(one.dataset.tab === wanted))
  for (const one of mateBox.querySelectorAll('[data-pane-of]'))
    one.hidden = one.dataset.paneOf !== wanted
}

const openMate = async ({ team, name }) => {
  const teams = teamsNow()
  const saved = teams.find(one => one.name === team)?.members.find(one => one.name === name)
  if (!saved || mateBox.open) return
  mate = { team, name }
  mateLook = saved.look ?? null
  mateBox.querySelector('#mate-title').textContent = `Edit ${saved.nickname || name}`
  const places = placesFor(teams, team, name)
  options(mateField('team'), places, team)
  mateBox.querySelector('.which').hidden = places.length < 2
  mateField('nickname').placeholder = name
  for (const one of mateWords) if (one !== 'reportsTo') mateField(one).value = saved[one] ?? ''
  drawMateTeam(saved.reportsTo ?? '')
  mateField('gender').value = saved.gender ?? 'neutral'
  mateTell('')
  showMateTab('Job')
  mateSave.disabled = true
  mateUndo.hidden = true
  mateBox.showModal()
  mateField('role').focus()

  try {
    await askFace()
    mate.was = mateNow()
    drawMate()
  } catch (error) {
    mateTell(error.message, true)
  }
}

const closeMate = isSure => {
  if (isSure || !Object.keys(mateChanges()).length) return mateBox.close()
  mateTell('You have changes. Save them, or press Cancel to drop them.')
}

const saveMate = async () => {
  if (mateSave.disabled) return
  mateSave.disabled = true
  mateTell('Saving...')

  try {
    const changes = mateChanges()
    if (changes.role === '') throw new Error('Give the job a title.')
    if (changes.model === '') throw new Error('Name the model they run on.')
    const said = await post({ staff: { act: 'edit', team: mate.team, name: mate.name, changes } })
    await refresh().catch(() => {})
    mateBox.close()
    popup(said)
  } catch (error) {
    mateTell(error.message, true)
    mateSave.disabled = false
  }
}

const partsNow = () => {
  const chosen = part => mateParts(part).find(one => one.checked)?.value ?? mateLook[part]
  const extras = mateParts('extras')
  const unseen = mateLook.extras.filter(one => !extras.some(input => input.value === one))
  const plain = ['hair', 'beard', 'clothes', 'mouth', 'brows', 'eyes'].map(part => [
    part,
    mateParts(part)[0].value || null,
  ])
  return {
    ...mateLook,
    ...Object.fromEntries(plain),
    skin: Number(chosen('skin')),
    hairColor: chosen('hairColor'),
    extras: [...extras.filter(one => one.checked).map(one => one.value), ...unseen],
  }
}

mateBox.addEventListener('input', event => {
  const { part, field } = event.target.dataset
  if (part && mateLook) return void newFace({ look: partsNow() })
  if (field === 'team') drawMateTeam('')
  if (field === 'gender') {
    const { was } = mate
    const isBack = was && was.gender === event.target.value
    return void newFace({ look: isBack ? JSON.parse(was.look) : null })
  }
  mateTell('')
  drawMate()
})
mateShuffle.addEventListener('click', () =>
  newFace({ shuffle: crypto.getRandomValues(new Uint32Array(1))[0] || 1 }),
)
mateUndo.addEventListener('click', () => {
  mateField('gender').value = mate.was.gender
  newFace({ look: JSON.parse(mate.was.look) })
})
mateSave.addEventListener('click', saveMate)
mateBox.addEventListener('cancel', event => {
  if (event.target !== mateBox) return
  event.preventDefault()
  closeMate(false)
})
mateBox.addEventListener('click', event => {
  const tab = event.target.closest('[data-tab]')
  if (tab) return showMateTab(tab.dataset.tab)
  if (event.target.closest('.mate-cancel')) return closeMate(true)
  if (event.target === mateBox || event.target.closest('.me-close')) closeMate(false)
})

const backBox = document.querySelector('.back-box')
const backSave = backBox.querySelector('.send button')
const backState = backBox.querySelector('.state')
const backField = name => fieldOf(backBox, name)

let backing = null

const backTell = (text, isError) => {
  backState.textContent = text
  backState.classList.toggle('failed', !!isError)
}

const oldLead = (team, { reportsTo }) => {
  const gone = team.former.find(one => one.name === reportsTo)
  return gone ? gone.replacedBy || gone.reportsTo : reportsTo
}

const isBackElsewhere = () => backBox.querySelector('[name=back]:checked').value === 'yes'

const drawBack = wanted => {
  const team = teamsNow().find(one => one.name === backField('team').value)
  backBox.querySelector('.back-new').hidden = !isBackElsewhere()
  const bosses = team.members.map(one => [one.name, one.nickname || one.name])
  options(backField('reportsTo'), [['', 'Nobody'], ...bosses], wanted)
}

const openBack = ({ team, name }) => {
  const teams = teamsNow()
  const home = teams.find(one => one.name === team)
  const saved = home?.former.find(one => one.name === name)
  if (!saved || backBox.open) return
  backing = { team, name }
  const lead = oldLead(home, saved)
  const places = placesFor(teams, team, name)
  backBox.querySelector('#back-title').textContent = `Bring back ${saved.nickname || name}`
  backBox.querySelector('.back-was').textContent =
    `${saved.role}, reports to ${lead ? calledIn(home, lead) : 'nobody'}`
  backBox.querySelector('[name=back]').checked = true
  options(backField('team'), places, team)
  backBox.querySelector('.which').hidden = places.length < 2
  backTell('')
  drawBack(lead ?? '')
  backBox.showModal()
  backBox.querySelector('[name=back]').focus()
}

const saveBack = async () => {
  backSave.disabled = true
  backTell('Saving...')

  try {
    const { team, name } = backing
    const place = backField('team').value
    const changes = {
      reportsTo: backField('reportsTo').value,
      ...(place !== team && { team: place }),
    }
    const said = await post({
      staff: { act: 'rehire', team, name, ...(isBackElsewhere() && { changes }) },
    })
    await refresh().catch(() => {})
    backBox.close()
    popup(said)
  } catch (error) {
    backTell(error.message, true)
  } finally {
    backSave.disabled = false
  }
}

backBox.addEventListener('input', () => {
  backTell('')
  drawBack()
})
backSave.addEventListener('click', saveBack)
backBox.addEventListener('click', event => {
  if (event.target === backBox || event.target.closest('.me-close')) backBox.close()
})
document.addEventListener('click', event => {
  const button = event.target.closest('.mate-edit, .mate-back')
  if (!button) return
  if (button.matches('.mate-edit')) openMate(button.dataset)
  else openBack(button.dataset)
})
