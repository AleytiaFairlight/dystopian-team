const MAX_ADDED = 4
const MAX_FILE = 10 * 1024 * 1024

const upload = async file => {
  if (file.size > MAX_FILE) throw new Error(`${file.name} is over 10 MB.`)
  let response

  try {
    response = await fetch(`/${board}/upload?name=${encodeURIComponent(file.name)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: file,
    })
  } catch {
    throw new Error("The forum isn't running. Open this page again from the board.")
  }

  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

const filePicker = root => {
  const input = root.querySelector('.file-pick')
  const shown = root.querySelector('.added')

  let kept = []
  let loading = 0

  const draw = (error = '') => {
    shown.replaceChildren(
      ...kept.map(one => {
        const row = make('div', '', one.name)
        const remove = make('button', 'button', 'Remove')
        remove.type = 'button'
        remove.onclick = () => {
          kept = kept.filter(other => other !== one)
          draw()
        }
        row.append(remove)
        return row
      }),
      ...(loading ? [make('div', 'small', 'Adding...')] : []),
      ...(error ? [make('div', 'failed', error)] : []),
    )
  }

  const add = async files => {
    const all = [...files]
    if (kept.length + loading + all.length > MAX_ADDED)
      return draw(`Add at most ${MAX_ADDED} files to one message.`)
    loading += all.length
    draw()
    let problem = ''

    for (const file of all) {
      try {
        kept.push(await upload(file))
      } catch (error) {
        problem = error.message
      }
      loading--
      draw(problem)
    }
  }

  root.querySelector('.file-open').addEventListener('click', () => input.click())
  input.addEventListener('change', () => {
    add(input.files)
    input.value = ''
  })

  return {
    get isBusy() {
      return loading > 0
    },
    get given() {
      return kept.length ? { files: kept } : {}
    },
    clear: () => {
      kept = []
      draw()
    },
  }
}

const SHOWN_CODE = 200_000
const fileBox = document.querySelector('.file-box')
const fileCode = fileBox.querySelector('pre')
const fileNote = fileBox.querySelector('p')

const viewFile = async ({ href, name }) => {
  fileBox.querySelector('#file-title').textContent = name
  fileCode.textContent = 'Loading...'
  fileNote.hidden = true
  fileBox.showModal()

  try {
    const response = await fetch(href)
    if (!response.ok) throw new Error(await response.text())
    const text = await response.text()
    fileCode.textContent = text.slice(0, SHOWN_CODE) || 'This file is empty.'
    fileNote.hidden = text.length <= SHOWN_CODE
    fileNote.textContent = 'This is only the start. Download the file to see the rest.'
  } catch (error) {
    fileCode.textContent = error.message
  }
}

fileBox.addEventListener('click', event => {
  if (event.target === fileBox || event.target.closest('.me-close')) fileBox.close()
})
document.addEventListener('click', event => {
  const button = event.target.closest('.file-view')
  if (button) viewFile(button.dataset)
})
