const phonePart = name => document.querySelector(`.phone ${name}`)
const TUNNEL = 'bulletin-tunnel'

let phoneAt = null
let isPhoneAsked = false

const tellPhone = (text, isError) => tellIn(document.querySelector('.phone'), text, isError)

const tunnelled = () => {
  const given = phonePart('input').value.trim()
  if (!given) return null

  try {
    const { protocol, origin } = new URL(/^https?:\/\//i.test(given) ? given : `https://${given}`)
    return /^https?:$/.test(protocol) ? origin : null
  } catch {
    return null
  }
}

const drawPhone = () => {
  phonePart('.phone-open').hidden = !phoneAt
  phonePart('.phone-on').hidden = !!phoneAt
  if (!phoneAt) return
  const { origin, path, port } = phoneAt
  const start = tunnelled() ?? origin
  const link = phonePart('.phone-link')
  phonePart('.phone-port').textContent = `http://localhost:${port}`
  phonePart('.qr').replaceChildren()
  link.hidden = !start
  if (!start) return tellPhone("This computer isn't on a network. Use a tunnel.", true)
  link.href = `${start}${path}#key=${secret}`
  link.textContent = start
  const code = qrOf(link.href)
  if (code) phonePart('.qr').append(code)
}

const openPhone = async () => {
  isPhoneAsked = true
  phonePart('.phone-on').disabled = true
  tellPhone('Starting...')

  try {
    phoneAt = JSON.parse(await post({ phone: 'on' }))
    tellPhone('')
    drawPhone()
    await refresh().catch(() => {})
  } catch (error) {
    tellPhone(error.message, true)
  } finally {
    phonePart('.phone-on').disabled = false
  }
}

const closePhone = async () => {
  phonePart('.phone-off').disabled = true

  try {
    const said = await post({ phone: 'off' })
    phoneAt = null
    drawPhone()
    tellPhone(said)
    await refresh().catch(() => {})
  } catch (error) {
    tellPhone(error.message, true)
  } finally {
    phonePart('.phone-off').disabled = false
  }
}

const showPhone = () => {
  const isHere = location.hash === '#settings-phone'
  const isOn = document.querySelector('.phone').dataset.on === 'true'
  if (isHere && secret && !isPhoneAsked && (isOn || opened.has('phone'))) openPhone()
}

phonePart('input').value = localStorage.getItem(TUNNEL) ?? ''
phonePart('input').addEventListener('input', event => {
  localStorage.setItem(TUNNEL, event.target.value.trim())
  drawPhone()
})
phonePart('.phone-on').addEventListener('click', openPhone)
phonePart('.phone-off').addEventListener('click', closePhone)
addEventListener('hashchange', showPhone)
drawPhone()
showPhone()
