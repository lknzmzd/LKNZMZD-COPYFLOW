const one = (selector) => document.querySelector(selector)
const all = (selector) => [...document.querySelectorAll(selector)]
const menu = one('.menu')
function showMenu(open) {
  one('#menu').classList.toggle('visible', open)
  menu.setAttribute('aria-expanded', String(open))
}
menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') !== 'true'))
one('#menu').addEventListener('click', () => showMenu(false))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') showMenu(false)
})

const connect = one('#connect')
function setup() {
  if (location.origin !== '[[origin]]') {
    one('#setupIntro').textContent =
      'Website buttons work only on [[host]]. On this preview, you can still try samples, download Copyflow or use your extension toolbar.'
  }
  if (!connect.open) connect.showModal()
}
one('#setup')?.addEventListener('click', setup)
one('#refresh').addEventListener('click', () => location.reload())
document.addEventListener('copyflow-unavailable', setup)
for (const button of all('[data-copyflow-open]')) {
  button.addEventListener('click', (e) => {
    if (!e.defaultPrevented) setup()
  })
}
let timer
function notice(text) {
  clearTimeout(timer)
  one('#toast').textContent = text
  timer = setTimeout(() => {
    one('#toast').textContent = ''
  }, 2400)
}
for (const button of all('[data-copy]')) {
  button.addEventListener('click', async () => {
    try {
      try {
        await navigator.clipboard.writeText(button.dataset.copy)
      } catch {
        const area = document.createElement('textarea')
        area.className = 'copyFallback'
        area.value = button.dataset.copy
        document.body.append(area)
        try {
          area.select()
          if (!document.execCommand('copy')) throw new Error('Manual copy required')
        } finally {
          area.remove()
          button.focus()
        }
      }
      button.classList.add('copied')
      notice('Copied to clipboard')
      setTimeout(() => button.classList.remove('copied'), 1600)
    } catch {
      const field = one('#manualText')
      field.value = button.dataset.copy
      one('#manual').showModal()
      field.select()
    }
  })
}
const search = one('.search input')
if (search) {
  const rows = all('.sampleRow')
  const filters = all('[data-filter]')
  let filter = 'all'
  function render() {
    const query = search.value.trim().toLowerCase()
    for (const button of filters)
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter))
    for (const row of rows) {
      const include =
        filter === 'pinned'
          ? row.querySelector('.pin').getAttribute('aria-pressed') === 'true'
          : row.dataset.kind === filter
      row.hidden = !(include && row.querySelector('.snippet').textContent.toLowerCase().includes(query))
    }
    one('#empty').hidden = rows.some((row) => !row.hidden)
  }
  search.addEventListener('input', render)
  for (const button of filters)
    button.addEventListener('click', () => {
      filter = button.dataset.filter
      search.value = ''
      render()
    })
  for (const button of all('.pin'))
    button.addEventListener('click', () => {
      const pressed = button.getAttribute('aria-pressed') !== 'true'
      button.setAttribute('aria-pressed', String(pressed))
      notice(pressed ? 'Sample pinned' : 'Sample unpinned')
      render()
    })
  render()
}
