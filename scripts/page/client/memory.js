const mindView = document.querySelector('#mind')
const mindText = mindView.querySelector('textarea')
const mindAbout = mindView.querySelector('.mind-about')
const mindCalled = mindView.querySelector('.mind-called')
const [mindSave, mindDrop] = mindView.querySelectorAll('.send button')
const mindState = mindView.querySelector('.state')

let mind = null
let isSure = false

const SURE = 'Delete for good'
const SURE_MS = 5000

const tellMind = (text, isError) => {
  mindState.textContent = text
  mindState.classList.toggle('failed', !!isError)
}

const unsure = () => {
  isSure = false
  mindDrop.textContent = 'Delete'
}

const actsOf = ({ skill, isNew, isKept, isHandover }) => {
  if (isNew) return { save: 'skill-new' }
  if (skill) return { save: 'skill', drop: 'skill-drop' }
  if (isKept) return { save: 'kept-edit', drop: 'kept-drop' }
  if (isHandover) return { save: 'handover', drop: 'handover-drop' }
  return { save: 'edit', drop: 'drop' }
}

const openMind = given => {
  mind = given
  const isSkill = !!mind.skill || !!mind.isNew
  const title = mind.isNew
    ? 'new skill'
    : isSkill
      ? `skill ${mind.skill}`
      : mind.label.toLowerCase()
  mindView.querySelector('h3').textContent = `${mind.name}, ${title}`
  mindCalled.hidden = !mind.isNew
  mindCalled.querySelector('input').value = ''
  mindDrop.hidden = !!mind.isNew
  mindView.querySelector('.mind-label').textContent = isSkill
    ? 'The skill'
    : mind.isHandover
      ? 'The handover'
      : 'The line'
  mindAbout.hidden = !isSkill
  mindAbout.querySelector('input').value = mind.about || ''
  mindText.maxLength = isSkill ? 8000 : mind.isHandover ? 3000 : 160
  mindText.classList.toggle('long', isSkill || !!mind.isHandover)
  mindText.value = mind.text
  unsure()
  tellMind('')
}

const sendMind = async act => {
  const { name, team, session, line } = mind
  const skill = mind.isNew ? mindCalled.querySelector('input').value.trim() : mind.skill
  mindSave.disabled = mindDrop.disabled = true
  tellMind('Saving...')

  try {
    const said = await post({
      mind: {
        act,
        name,
        team,
        session,
        line,
        skill,
        ...(act === actsOf(mind).save ? { text: mindText.value } : {}),
        ...(act.startsWith('skill') && act !== 'skill-drop'
          ? { about: mindAbout.querySelector('input').value }
          : {}),
      },
    })

    tellMind('')
    await refresh().catch(() => {})
    popup(said)
    if (location.hash === '#mind') history.back()
  } catch (error) {
    tellMind(error.message, true)
  } finally {
    mindSave.disabled = mindDrop.disabled = false
    unsure()
  }
}

mindSave.addEventListener('click', () => {
  if (mind) sendMind(actsOf(mind).save)
})
mindDrop.addEventListener('click', () => {
  if (!mind) return

  if (!isSure) {
    isSure = true
    mindDrop.textContent = SURE
    return
  }

  sendMind(actsOf(mind).drop)
})

const dropMind = async button => {
  if (button.textContent !== SURE) {
    button.textContent = SURE
    setTimeout(() => {
      if (!button.disabled) button.textContent = 'Delete'
    }, SURE_MS)
    return
  }

  const given = JSON.parse(button.dataset.mind)
  const { name, team, session, line, skill } = given
  button.disabled = true

  try {
    const said = await post({
      mind: { act: actsOf(given).drop, name, team, session, line, skill },
    })

    popup(said)
    await refresh().catch(() => {})
  } catch (error) {
    popup(error.message, '', true)
  } finally {
    button.disabled = false
    button.textContent = 'Delete'
  }
}

const actOnMind = async button => {
  button.disabled = true

  try {
    const said = await post({ mind: JSON.parse(button.dataset.mind) })
    popup(said)
    await refresh().catch(() => {})
  } catch (error) {
    popup(error.message, '', true)
  } finally {
    button.disabled = false
  }
}

document.addEventListener('click', event => {
  const act = event.target.closest('.mind-act')
  if (act) return void actOnMind(act)
  const drop = event.target.closest('.mind-drop')
  if (drop && event.detail < 2) dropMind(drop)
  const link = event.target.closest('.mind-edit')
  if (link) openMind(JSON.parse(link.dataset.mind))
  const part = event.target.closest('[data-part]')

  if (part) {
    for (const one of document.querySelectorAll('[data-part]'))
      one.setAttribute('aria-pressed', String(one === part))
    drawMinds()
  }
})
document.addEventListener('change', event => {
  if (event.target.closest('.mind-session')) drawMinds()
})

const drawMinds = () => {
  const part = document.querySelector('[data-part][aria-pressed=true]').dataset.part
  for (const one of document.querySelectorAll('.mind-kind'))
    one.hidden = part ? one.dataset.kind !== part : 'empty' in one.dataset
  for (const pick of document.querySelectorAll('.mind-session'))
    for (const one of pick.closest('.minds').querySelectorAll('.session'))
      one.hidden = one.dataset.session !== pick.value
  if (!mind && location.hash === '#mind') location.hash = '#memory'
}

drawMinds()
