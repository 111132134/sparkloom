const engine = particleEngine()
const $ = (id) => document.getElementById(id)
const { controls, presets, fps, duration } = engine
const draw = engine.renderer($('effect'))
const total = duration * fps
let settings = engine.preset('iron')
let particles, filmTimer, messageTimer, dragId
let frame = 121,
  playing = false,
  since,
  base
const films = []

function report(message) {
  clearTimeout(messageTimer)
  $('message').hidden = false
  $('message').textContent = message
  messageTimer = setTimeout(() => ($('message').hidden = true), 4000)
}
function refresh() {
  const count = draw(settings, particles, frame / fps)
  $('clock').textContent = (frame / fps).toFixed(3) + ' s'
  $('frame').textContent = String(frame).padStart(3, '0') + ' / ' + (total - 1) + ' 帧'
  $('count').textContent = count + ' 颗'
  $('time').value = frame
  $('cursor').style.left = `clamp(5px, ${(frame / (total - 1)) * 100}%, 100% - 5px)`
  $('previous').disabled = frame === 0
  $('next').disabled = frame === total - 1
}
function setPlaying(value) {
  playing = value
  since = performance.now()
  base = frame
  $('play').title = playing ? '暂停' : '播放'
  $('play').setAttribute('aria-label', $('play').title)
  $('play').innerHTML =
    `<svg viewBox="0 0 20 20"><path d="${playing ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M4 2l13 8-13 8Z'}"/></svg>`
}
function tick(now) {
  if (playing) {
    let next = base + Math.floor((Math.max(0, now - since) * fps) / 1000)
    if (next >= total && !$('loop').checked) {
      next = total - 1
      setPlaying(false)
    }
    if (next % total !== frame) {
      frame = next % total
      refresh()
    }
  }
  requestAnimationFrame(tick)
}
function seek(n) {
  setPlaying(false)
  frame = Math.max(0, Math.min(total - 1, n))
  refresh()
}
$('play').onclick = () => {
  if (!playing && frame === total - 1) seek(0)
  setPlaying(!playing)
}
$('time').max = total - 1
$('time').oninput = (e) => seek(+e.target.value)
$('previous').onclick = () => seek(frame - 1)
$('next').onclick = () => seek(frame + 1)
$('loop').onchange = () => setPlaying(playing)
document.addEventListener('keydown', (e) => {
  if (e.target.matches('button,input')) return
  if (e.code === 'Space') {
    $('play').click()
    e.preventDefault()
  }
  if (e.code === 'ArrowLeft') seek(frame - 1)
  if (e.code === 'ArrowRight') seek(frame + 1)
})
$('checkers').onclick = () => {
  const checked = $('effect').parentElement.classList.toggle('transparent')
  $('checkers').setAttribute('aria-pressed', String(checked))
}
function thumbnail(parent) {
  const c = document.createElement('canvas')
  c.width = 176
  c.height = 110
  parent.append(c)
  return engine.renderer(c)
}
for (let i = 0; i < 12; i++) films.push(thumbnail($('strip')))
function updateFilm() {
  films.forEach((paint, i) => paint(settings, particles, (duration * (i + 0.5)) / films.length))
}
function generate() {
  particles = engine.emit(settings)
  refresh()
  clearTimeout(filmTimer)
  filmTimer = setTimeout(updateFilm, 120)
}
function syncPosition() {
  for (const axis of ['x', 'y']) $(axis).value = Math.round(settings[axis] * 1000) / 10
}
function syncControl(key) {
  const range = $('range-' + key)
  range.value = $(key).value = settings[key]
  range.style.setProperty(
    '--progress',
    (100 * (settings[key] - range.min)) / (range.max - range.min) + '%',
  )
}
function sync() {
  $('style').textContent = presets[settings.type].name
  for (const button of $('presets').children)
    button.setAttribute('aria-pressed', String(button.dataset.type === settings.type))
  for (const key of Object.keys(controls)) syncControl(key)
  $('seed').value = settings.seed
  settings.colors.forEach((color, i) => ($('color' + i).value = color))
  syncPosition()
}
function apply(next) {
  try {
    settings = engine.parse(next)
    finishDrag()
  } catch (error) {
    report(error.message)
    sync()
    return
  }
  $('message').hidden = true
  generate()
  sync()
}
for (const [type, p] of Object.entries(presets)) {
  const button = document.createElement('button')
  button.dataset.type = type
  const sample = engine.preset(type)
  thumbnail(button)(sample, engine.emit(sample), 2)
  button.append(p.name)
  button.onclick = () => {
    if (type !== settings.type) apply(engine.preset(type))
  }
  $('presets').append(button)
}
$('reset').onclick = () => apply(engine.preset(settings.type))
$('seed').onchange = (e) => apply({ ...settings, seed: e.target.valueAsNumber })
$('reroll').onclick = () => apply({ ...settings, seed: 1 + Math.floor(Math.random() * 99999999) })
for (let i = 0; i < 3; i++) {
  const input = document.createElement('input')
  input.type = 'color'
  input.id = 'color' + i
  input.setAttribute('aria-label', '颜色 ' + (i + 1))
  input.oninput = () => {
    settings.colors[i] = input.value
    generate()
  }
  $('palette').append(input)
}
for (const [key, [label, min, max, step, unit]] of Object.entries(controls)) {
  const div = document.createElement('div')
  div.className = 'control'
  div.innerHTML = `<div class="row"><label for="${key}">${label}</label><input id="${key}" type="number" min="${min}" max="${max}" step="${step}"><span class="unit">${unit}</span></div>
  <input type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" id="range-${key}">`
  $('controls').append(div)
  $('range-' + key).oninput = (e) => {
    settings[key] = +e.target.value
    syncControl(key)
    generate()
  }
  $(key).onchange = (e) => apply({ ...settings, [key]: e.target.valueAsNumber })
}
for (const axis of ['x', 'y'])
  $(axis).onchange = (e) => apply({ ...settings, [axis]: e.target.valueAsNumber / 100 })
const canvas = $('effect')
function drag(e) {
  if (e.pointerId !== dragId) return
  const rect = canvas.getBoundingClientRect()
  const ratio = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000
  settings.x = ratio((e.clientX - rect.x) / rect.width)
  settings.y = ratio((e.clientY - rect.y) / rect.height)
  $('marker').hidden = false
  $('marker').style.left = settings.x * 100 + '%'
  $('marker').style.top = settings.y * 100 + '%'
  syncPosition()
  generate()
}
canvas.onpointerdown = (e) => {
  if (dragId !== undefined || e.button !== 0) return
  dragId = e.pointerId
  if (e.isTrusted) canvas.setPointerCapture(dragId)
  drag(e)
}
canvas.onpointermove = drag
function finishDrag() {
  dragId = undefined
  $('marker').hidden = true
}
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      if (e.pointerId === dragId) finishDrag()
    }

function download(blob, name) {
  if (!blob) return report('无法生成图像')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function fileName() {
  return settings.type + '-' + settings.seed
}
$('png').onclick = () => {
  const name = fileName() + '-' + frame + '.png'
  canvas.toBlob((blob) => download(blob, name), 'image/png')
}
$('html').onclick = () => {
  const source = playerHtml(engine, settings, frame)
  download(new Blob([source], { type: 'text/html;charset=utf-8' }), fileName() + '.html')
}
$('save').onclick = () =>
  download(
    new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' }),
    fileName() + '.json',
  )
$('load').onclick = () => $('file').click()
$('file').onchange = async () => {
  const file = $('file').files[0]
  if (!file) return
  $('file').value = ''
  if (file.size > 20000) return report('请选择 20 KB 以内的参数文件')
  let data
  try {
    data = JSON.parse(await file.text())
  } catch (error) {
    report(error instanceof SyntaxError ? 'JSON 格式有误' : error.message)
    return
  }
  apply(data)
}

sync()
generate()
setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches)
requestAnimationFrame(tick)
