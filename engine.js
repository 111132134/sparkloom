// All positions are measured in a 1200 × 750 reference frame.
// The exported player embeds this same function, with no closure dependencies.
function particleEngine() {
  const width = 1200,
    height = 750,
    fps = 60,
    duration = 6
  const presets = {
    iron: {
      name: '打铁花',
      x: 0.39,
      y: 0.84,
      rate: 438,
      speed: 751,
      spread: 103,
      direction: 19,
      gravity: 503,
      wind: 17,
      life: 2.15,
      size: 3.1,
      trail: 0.29,
      colors: ['#fff9c1', '#ffa638', '#fa4321'],
    },
    paper: {
      name: '剪彩',
      x: 0.48,
      y: 0.86,
      rate: 128,
      speed: 889,
      spread: 86,
      direction: 3,
      gravity: 578,
      wind: 8,
      life: 3.1,
      size: 13,
      trail: 0.04,
      colors: ['#f3c335', '#fa6359', '#60e8be'],
    },
    firefly: {
      name: '流萤',
      x: 0.5,
      y: 0.51,
      rate: 61,
      speed: 152,
      spread: 360,
      direction: 0,
      gravity: -7,
      wind: 0,
      life: 5.1,
      size: 4.2,
      trail: 0.07,
      colors: ['#dbff88', '#59f6b8', '#fcf99d'],
    },
    bloom: {
      name: '花吹雪',
      x: 0.36,
      y: 0.08,
      rate: 58,
      speed: 175,
      spread: 135,
      direction: 93,
      gravity: 65,
      wind: 85,
      life: 5.4,
      size: 16,
      trail: 0.08,
      colors: ['#ffbfc2', '#ff7c8c', '#fff2df'],
    },
  }
  const controls = {
    rate: ['每秒发射', 5, 500, 1, '颗'],
    speed: ['初速', 0, 1200, 1, 'px/s'],
    direction: ['朝向', -180, 180, 1, '°'],
    spread: ['张角', 0, 360, 1, '°'],
    gravity: ['重力', -300, 950, 1, 'px/s²'],
    wind: ['横风', -320, 320, 1, 'px/s'],
    life: ['寿命', 0.25, 5.5, 0.05, 's'],
    size: ['大小', 0.5, 30, 0.1, 'px'],
    trail: ['拖尾', 0, 0.45, 0.01, 's'],
  }
  function preset(type) {
    const { name, ...settings } = presets[type]
    return { version: 1, type, seed: 71832, ...settings, colors: [...settings.colors] }
  }
  function parse(data) {
    if (data?.version !== 1 || typeof data.type !== 'string' || !Object.hasOwn(presets, data.type))
      throw Error('请选择 Sparkloom 参数文件')
    const p = preset(data.type)
    const fields = {
      ...controls,
      x: ['水平位置', 0, 1, 0.001],
      y: ['垂直位置', 0, 1, 0.001],
      seed: ['种子', 1, 99999999, 1],
    }
    for (const [key, [name, min, max, step]] of Object.entries(fields)) {
      const v = data[key]
      if (
        !Number.isFinite(v) ||
        v < min ||
        v > max ||
        (step === 1 ? !Number.isInteger(v) : Math.abs(Math.round((v - min) / step) * step + min - v) > 1e-8)
      )
        throw Error(name + '的数值或精度有误')
      p[key] = v
    }
    if (
      !Array.isArray(data.colors) ||
      data.colors.length !== 3 ||
      data.colors.some((c) => typeof c !== 'string' || !/^#[a-f0-9]{6}$/i.test(c))
    )
      throw Error('需要三种六位十六进制颜色')
    p.colors = [...data.colors]
    return p
  }
  function randomGenerator(seed) {
    let state = seed
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
  }
  // Spawn times wrap over the six-second loop. At any frame the age alone
  // determines the pose, so a seek does not require replaying earlier frames.
  function emit(p) {
    const random = randomGenerator(p.seed)
    const particles = []
    for (let k = 0; k < p.rate * duration; k++) {
      const theta = ((p.direction + (random() - 0.5) * p.spread) * Math.PI) / 180
      const v = p.speed * (0.24 + 0.88 * Math.sqrt(random()))
      const jitter = p.type === 'bloom' ? 470 : p.type === 'firefly' ? 590 : p.type === 'paper' ? 40 : 9
      const depth = random()
      particles.push({
        birth: (k + random()) / p.rate,
        x: p.x * width + jitter * (random() - 0.5),
        y: p.y * height + jitter * 0.52 * (random() - 0.5),
        vx: Math.sin(theta) * v,
        vy: -Math.cos(theta) * v,
        life: p.life * (0.54 + 0.46 * random()),
        r: p.size * (0.22 + 0.98 * depth ** 2),
        phase: random() * Math.PI * 2,
        spin: (random() - 0.5) * 11,
        shade: Math.floor(random() * 3),
        glint: random(),
        trail: p.trail * (0.14 + random() ** 2),
      })
    }
    return particles
  }
  function point(p, b, t) {
    const air = p.type === 'iron' ? 0.19 : p.type === 'paper' ? 0.36 : 0.57
    const travel = (1 - Math.exp(-air * t)) / air
    let x = b.x + b.vx * travel + p.wind * t,
      y = b.y + b.vy * travel + 0.5 * p.gravity * t * t
    if (p.type !== 'iron') {
      const wave = p.type === 'firefly' ? 46 : p.type === 'paper' ? 14 : 62
      x += wave * (Math.sin(2 * t + b.phase) - Math.sin(b.phase))
      y += wave * 0.48 * (Math.cos(2.7 * t + b.phase) - Math.cos(b.phase))
    }
    return [x, y]
  }
  function at(p, particles, time) {
    const t = ((time % duration) + duration) % duration
    const live = []
    for (const b of particles) {
      const age = (t - b.birth + duration) % duration
      if (age >= b.life) continue
      const [x, y] = point(p, b, age)
      const f = age / b.life
      live.push({ b, x, y, age, f })
    }
    return live
  }
  function renderer(canvas) {
    const ctx = canvas.getContext('2d')
    // Reuse one soft brush per colour. These are radial gradients drawn
    // locally, including in the self-contained HTML export.
    const brushes = new Map()
    function halo(x, y, r, color, opacity) {
      if (r <= 0 || opacity <= 0) return
      if (!brushes.has(color)) {
        if (brushes.size > 24) brushes.clear()
        const layer = document.createElement('canvas')
        layer.width = layer.height = 160
        const g = layer.getContext('2d')
        const gradient = g.createRadialGradient(80, 80, 0, 80, 80, 80)
        gradient.addColorStop(0, color)
        gradient.addColorStop(0.14, color + 'ab')
        gradient.addColorStop(0.48, color + '2b')
        gradient.addColorStop(1, color + '00')
        g.fillStyle = gradient
        g.fillRect(0, 0, 160, 160)
        brushes.set(color, layer)
      }
      ctx.globalAlpha = opacity
      ctx.drawImage(brushes.get(color), x - r, y - r, 2 * r, 2 * r)
    }
    function light(x, y, r, color, opacity) {
      ctx.fillStyle = color
      ctx.globalAlpha = opacity
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    function twinkle(x, y, r, color, opacity) {
      ctx.fillStyle = color
      ctx.globalAlpha = opacity
      ctx.beginPath()
      ctx.moveTo(x - r, y)
      ctx.lineTo(x - r * 0.09, y - r * 0.09)
      ctx.lineTo(x, y - r * 0.68)
      ctx.lineTo(x + r * 0.09, y - r * 0.09)
      ctx.lineTo(x + r, y)
      ctx.lineTo(x + r * 0.09, y + r * 0.09)
      ctx.lineTo(x, y + r * 0.68)
      ctx.lineTo(x - r * 0.09, y + r * 0.09)
      ctx.fill()
    }
    function trail(p, b, x, y, age, color, alpha, r) {
      if (!b.trail) return
      const start = Math.max(0, age - b.trail)
      const [tx, ty] = point(p, b, start)
      const [mx, my] = point(p, b, (start + age) / 2)
      ctx.globalAlpha = alpha
      ctx.lineWidth = r
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.quadraticCurveTo(2 * mx - 0.5 * (x + tx), 2 * my - 0.5 * (ty + y), x, y)
      ctx.stroke()
    }
    function confetti(p, b, x, y, age, alpha) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(b.spin * age + b.phase)
      const squash = Math.sin(b.phase + age * 5)
      ctx.scale(b.r * (0.16 + 0.84 * Math.abs(squash)), b.r)
      ctx.fillStyle = p.colors[b.shade]
      ctx.globalAlpha = alpha * (0.6 + 0.4 * Math.abs(squash))
      if (p.type === 'paper') {
        ctx.fillRect(-0.64, -1, 1.28, 2)
        ctx.fillStyle = squash < 0 ? '#2a1520' : '#fff'
        ctx.globalAlpha = alpha * 0.25
        ctx.fillRect(-0.64, -1, 1.28, 0.92)
      } else {
        ctx.beginPath()
        ctx.moveTo(0, 1.1)
        ctx.bezierCurveTo(-1.3, 0.06, -0.51, -1.45, 0, -0.84)
        ctx.bezierCurveTo(0.7, -1.54, 1.12, 0.3, 0, 1.1)
        ctx.fill()
        ctx.fillStyle = '#fff3d4'
        ctx.globalAlpha = alpha * 0.32
        ctx.quadraticCurveTo(-0.24, 0.24, 0, -0.84)
        ctx.fill()
      }
      ctx.restore()
    }
    return function draw(p, particles, time) {
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
      ctx.clearRect(0, 0, width, height)
      const hot = p.type === 'iron',
        flies = p.type === 'firefly'
      ctx.globalCompositeOperation = hot || flies ? 'lighter' : 'source-over'
      ctx.lineCap = 'round'
      const live = at(p, particles, time)
      const [core, mid, end] = p.colors
      if (hot) {
        const x = p.x * width,
          y = p.y * height
        const pulse = Math.sin(time * Math.PI * 4) * Math.cos(time * Math.PI * 7)
        halo(x, y, 360 + 21 * pulse, end, 0.27)
        halo(x, y, 130 + 9 * pulse, mid, 0.28)
        halo(x, y, 86, mid, 0.75)
        twinkle(x, y, 39 + 14 * pulse, core, 0.85)
      }
      for (const { b, x, y, age, f } of live) {
        const flash = 0.5 + 0.5 * Math.sin(b.phase + age * (hot ? 19 : 4.5))
        const opacity = Math.min(1, (1 - f) * 4, age * 12)
        if (hot) {
          const c = f < 0.16 ? core : f < 0.65 ? mid : end
          const a = opacity * (0.39 + 0.61 * flash)
          const r = b.r * (1 - 0.55 * f)
          trail(p, b, x, y, age, end, 0.19 * a, r * 2.3)
          trail(p, b, x, y, age, c, 0.85 * a, Math.max(0.4, r * 0.54))
          halo(x, y, r * 11, f < 0.42 ? mid : end, a * 0.48)
          if (b.glint > 0.75 && f > 0.24) {
            // Small fragments shear off behind the hot tip.
            const span = (f - 0.24) * 42
            for (let j = 1; j <= 5; j++) {
              const angle = b.phase + 2.4 * j
              const dx = span * (Math.cos(angle) - b.vx * 0.0012)
              const dy = span * (Math.sin(angle) - b.vy * 0.0009)
              light(x + dx, y + dy, r * (0.23 + 0.08 * (j % 3)), mid, a * (0.92 - j * 0.1))
            }
          }
          light(x, y, r * 0.72, c, a)
          if (b.glint > 0.915 && flash > 0.62) {
            halo(x, y, r * 11, mid, a)
            twinkle(x, y, r * 6, core, a * 0.92)
          }
        } else if (flies) {
          const c = p.colors[b.shade]
          const a = opacity * (0.1 + 0.9 * flash)
          trail(p, b, x, y, age, c, 0.35 * a, b.r * 0.4)
          halo(x, y, b.r * 13, c, 0.48 * a)
          halo(x, y, b.r * 4, c, a)
          light(x, y, b.r * 0.64, core, a)
          if (b.glint > 0.85) twinkle(x, y, b.r * 5, c, a)
        } else {
          trail(p, b, x, y, age, p.colors[b.shade], opacity * 0.15, b.r * 0.55)
          confetti(p, b, x, y, age, opacity)
        }
      }
      ctx.globalAlpha = 1
      return live.length
    }
  }
  return { presets, controls, preset, parse, emit, point, at, renderer, width, height, fps, duration }
}
if (typeof module !== 'undefined') module.exports = particleEngine
