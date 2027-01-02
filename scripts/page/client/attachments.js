let kindShown = ''

const drawAttachments = () => {
  const view = document.querySelector('#attachments')
  const buttons = [...view.querySelectorAll('[data-shown]')]
  const chosen = buttons.find(one => one.dataset.shown === kindShown) || buttons[0]
  const { shown } = chosen.dataset
  for (const one of buttons) one.setAttribute('aria-pressed', String(one === chosen))
  for (const tile of view.querySelectorAll('.gallery > li'))
    tile.toggleAttribute('data-out', !!shown && tile.dataset.kind !== shown)
  paginate(view)
}

document.addEventListener('click', event => {
  const button = event.target.closest('#attachments [data-shown]')
  if (!button) return
  kindShown = button.dataset.shown
  openPages.delete('attachments')
  drawAttachments()
})

drawAttachments()
