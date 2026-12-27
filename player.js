// Keep this function free of outer state: it also runs inside the downloaded file.
function playEffect(data, start) {
  const engine = particleEngine()
  const p = engine.parse(data)
  const particles = engine.emit(p)
  const canvas = document.querySelector('canvas')
  const draw = engine.renderer(canvas)
  const period = engine.duration * engine.fps
  let frame = start,
    base = frame,
    since = performance.now()
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  function tick(now) {
    if (playing) {
      const next = (base + Math.floor((Math.max(0, now - since) * engine.fps) / 1000)) % period
      if (next !== frame) {
        frame = next
        draw(p, particles, frame / engine.fps)
      }
    }
    requestAnimationFrame(tick)
  }
  function toggle() {
    playing = !playing
    since = performance.now()
    base = frame
  }
  canvas.onclick = toggle
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault()
      toggle()
    }
  })
  draw(p, particles, frame / engine.fps)
  requestAnimationFrame(tick)
}
function playerHtml(engine, params, frame) {
  const data = engine.parse(params)
  if (!Number.isInteger(frame) || frame < 0 || frame >= engine.fps * engine.duration)
    throw Error('无效帧号')
  return `<!doctype html>
<html lang="zh-CN">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${engine.presets[data.type].name} · Sparkloom</title>
<style>
body{margin:0;background:#0b0a0b;display:grid;place-items:center;height:100dvh}
canvas{width:min(100vw,160dvh);height:auto;cursor:pointer}
</style>
<canvas width="${engine.width}" height="${engine.height}" title="点击或按空格暂停、继续"></canvas>
<script>
${particleEngine.toString()}
${playEffect.toString()}
playEffect(${JSON.stringify(data)},${frame})
</script>
</html>`
}
