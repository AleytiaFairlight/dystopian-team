const phoneBox = document.querySelector('.phone-box')
const phoneCode = phoneBox.querySelector('.qr')
const phoneLink = phoneBox.querySelector('.phone-link')
const phoneTunnel = phoneBox.querySelector('input')
const phoneOff = phoneBox.querySelector('.phone-off')
const phoneState = phoneBox.querySelector('.state')
const TUNNEL = 'bulletin-tunnel'

let phoneAt = null

const tellPhone = (text, isError) => {
  phoneState.textContent = text
  phoneState.classList.toggle('failed', !!isError)
}

const tunnelled = () => {
  const given = phoneTunnel.value.trim()
  if (!given) return null

  try {
    const { protocol, origin } = new URL(/^https?:\/\//i.test(given) ? given : `https://${given}`)
    return /^https?:$/.test(protocol) ? origin : null
  } catch {
    return null
  }
}

const drawPhone = () => {
  phoneCode.replaceChildren()
  phoneLink.hidden = true
  if (!phoneAt) return
  const { origin, path, port } = phoneAt
  phoneBox.querySelector('.phone-port').textContent = `http://localhost:${port}`
  const start = tunnelled() ?? origin
  if (!start) return tellPhone("This computer isn't on a network. Use a tunnel.", true)
  tellPhone('')
  const address = `${start}${path}#key=${secret}`
  phoneLink.href = address
  phoneLink.textContent = start
  phoneLink.hidden = false
  const code = qrOf(address)
  if (code) phoneCode.append(code)
}

const openPhone = async () => {
  if (phoneBox.open) return
  phoneAt = null
  phoneTunnel.value = localStorage.getItem(TUNNEL) ?? ''
  phoneOff.disabled = true
  drawPhone()
  tellPhone('Starting...')
  phoneBox.showModal()

  try {
    phoneAt = JSON.parse(await post({ phone: 'on' }))
    phoneOff.disabled = false
    drawPhone()
  } catch (error) {
    tellPhone(error.message, true)
  }
}

phoneTunnel.addEventListener('input', () => {
  localStorage.setItem(TUNNEL, phoneTunnel.value.trim())
  drawPhone()
})
phoneOff.addEventListener('click', async () => {
  phoneOff.disabled = true

  try {
    popup(await post({ phone: 'off' }))
    phoneBox.close()
  } catch (error) {
    phoneOff.disabled = false
    tellPhone(error.message, true)
  }
})
phoneBox.addEventListener('click', event => {
  if (event.target === phoneBox || event.target.closest('.me-close')) phoneBox.close()
})
document.addEventListener('click', event => {
  if (!event.target.closest('.me-phone')) return
  settingsBox.close()
  openPhone()
})
if (wantsPhone && secret) openPhone()
