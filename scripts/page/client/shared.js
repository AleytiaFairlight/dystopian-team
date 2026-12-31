const teamPick = make('input')
teamPick.type = 'file'
teamPick.multiple = true

let pickingFor = null

const shareWith = async (button, share) => {
  const label = button.textContent === SURE ? 'Remove' : button.textContent
  button.disabled = true
  button.textContent = 'Saving...'

  try {
    popup(await post({ share: { team: button.dataset.team, ...(await share()) } }))
    await refresh().catch(() => {})
  } catch (error) {
    popup(error.message, '', true)
  } finally {
    button.disabled = false
    if (button.textContent === 'Saving...') button.textContent = label
  }
}

const uploadAll = async files => {
  if (files.length > MAX_ADDED) throw new Error(`Add at most ${MAX_ADDED} files at once.`)
  const kept = []
  for (const file of files) kept.push(await upload(file))
  return { files: kept }
}

const postedIn = href => {
  const [id, name] = href.split('/').slice(-2)
  return { id, name: decodeURIComponent(name) }
}

teamPick.addEventListener('change', () => {
  const files = [...teamPick.files]
  teamPick.value = ''
  if (files.length && pickingFor) shareWith(pickingFor, () => uploadAll(files))
})
document.addEventListener('click', event => {
  const add = event.target.closest('.team-add')
  if (add) {
    pickingFor = add
    return teamPick.click()
  }

  const keep = event.target.closest('.team-keep')
  if (keep) return void shareWith(keep, () => ({ posted: [postedIn(keep.dataset.href)] }))

  const drop = event.target.closest('.team-drop')
  if (!drop || event.detail > 1) return
  if (drop.textContent === SURE) return void shareWith(drop, () => ({ drop: drop.dataset.name }))
  drop.textContent = SURE
  setTimeout(() => {
    if (!drop.disabled) drop.textContent = 'Remove'
  }, SURE_MS)
})
