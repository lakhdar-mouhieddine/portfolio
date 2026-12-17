// Generative stargazer lilies, drawn stroke by stroke on a <canvas>.
//
// Every flower is modelled as a small 3D surface (six recurved tepals around a
// cup-shaped throat), projected to 2D, then painted with thousands of short
// strokes, dark spots, a lime nectary stripe and fuzzy lavender edge hairs.
// Each flower head is painted once into its own offscreen sprite, progressively,
// so the bouquet visibly draws itself in. After that the sprites are only
// composited every frame, which keeps the slow drifting / swaying cheap.

const TAU = Math.PI * 2

// ------------------------------------------------------------------ helpers

export function mulberry32(seed) {
  let a = seed >>> 0
  return function rng() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a, b, t) => a + (b - a) * t
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k]
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function normalize3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

const LIGHT = normalize3([-0.35, -0.55, 0.8])

const PAL = {
  crimson: [140, 10, 56],
  magenta: [200, 26, 104],
  pink: [236, 78, 150],
  blush: [248, 168, 212],
  white: [253, 236, 252],
  lime: [214, 238, 96],
  yellowGreen: [168, 206, 62],
  green: [88, 138, 52],
  spot: [86, 6, 34],
  backPink: [226, 148, 192],
  backGreen: [178, 206, 124],
  hairA: [255, 246, 255],
  hairB: [206, 172, 255],
  filament: [196, 228, 84],
  filamentDark: [120, 168, 44],
  anther: [150, 66, 26],
  antherLight: [212, 116, 48],
  stigma: [112, 160, 40],
}

// ------------------------------------------------------------ stroke batches

// A list of short line segments. Colours / widths are quantised into styles so
// a chunk of segments can be stroked with one path per style.
class StrokeBatch {
  constructor() {
    this.d = []
    this.styles = []
    this.keys = new Map()
    this.count = 0
  }

  add(x1, y1, x2, y2, rgb, a, w) {
    const r = clamp(Math.round(rgb[0] / 6) * 6, 0, 255)
    const g = clamp(Math.round(rgb[1] / 6) * 6, 0, 255)
    const b = clamp(Math.round(rgb[2] / 6) * 6, 0, 255)
    const aa = Math.round(clamp(a, 0, 1) * 20) / 20
    const ww = Math.max(0.5, Math.round(w * 4) / 4)
    const key = `${r},${g},${b},${aa},${ww}`
    let si = this.keys.get(key)
    if (si === undefined) {
      si = this.styles.length
      this.styles.push({ color: `rgba(${r},${g},${b},${aa})`, w: ww })
      this.keys.set(key, si)
    }
    this.d.push(x1, y1, x2, y2, si)
    this.count++
  }

  draw(ctx, from, to) {
    const d = this.d
    const groups = new Map()
    for (let i = from; i < to; i++) {
      const o = i * 5
      const si = d[o + 4]
      let list = groups.get(si)
      if (!list) groups.set(si, (list = []))
      list.push(o)
    }
    ctx.lineCap = 'round'
    groups.forEach((list, si) => {
      const st = this.styles[si]
      ctx.strokeStyle = st.color
      ctx.lineWidth = st.w
      ctx.beginPath()
      for (let k = 0; k < list.length; k++) {
        const o = list[k]
        ctx.moveTo(d[o], d[o + 1])
        ctx.lineTo(d[o + 2], d[o + 3])
      }
      ctx.stroke()
    })
  }
}

// An offscreen canvas plus a queue of drawing jobs that can be replayed a few
// thousand strokes at a time, so the picture "draws itself" over several frames.
class Sprite {
  constructor(w, h, dpr) {
    this.w = w
    this.h = h
    this.canvas = document.createElement('canvas')
    this.canvas.width = Math.max(1, Math.ceil(w * dpr))
    this.canvas.height = Math.max(1, Math.ceil(h * dpr))
    this.ctx = this.canvas.getContext('2d')
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.dpr = dpr
    this.jobs = []
    this.ji = 0
    this.jc = 0
    this.total = 0
    this.done = 0
  }

  batch(b) {
    if (b.count) {
      this.jobs.push({ b, n: b.count })
      this.total += b.count
    }
  }

  fn(f, cost = 40) {
    this.jobs.push({ f, n: cost })
    this.total += cost
  }

  get finished() {
    return this.ji >= this.jobs.length
  }

  step(budget) {
    let used = 0
    while (used < budget && this.ji < this.jobs.length) {
      const j = this.jobs[this.ji]
      if (j.f) {
        this.ctx.save()
        j.f(this.ctx, this.dpr)
        this.ctx.restore()
        used += j.n
        this.ji++
        continue
      }
      const take = Math.min(j.n - this.jc, budget - used)
      j.b.draw(this.ctx, this.jc, this.jc + take)
      this.jc += take
      used += take
      if (this.jc >= j.n) {
        this.ji++
        this.jc = 0
      }
    }
    this.done += used
    return used
  }

  release() {
    this.canvas.width = 0
    this.canvas.height = 0
    this.jobs = []
  }
}

// ------------------------------------------------------------- the flower

// Narrow claw at the base, widest around 40 %, pointed tip.
const W_A = 0.5
const W_B = 0.85
const W_TMAX = W_A / (W_A + W_B)
const W_MAX = Math.pow(W_TMAX, W_A) * Math.pow(1 - W_TMAX, W_B)
const widthProfile = (t) => (Math.pow(clamp(t, 0, 1), W_A) * Math.pow(clamp(1 - t, 0, 1), W_B)) / W_MAX

// Orthographic camera: tilt the flower by `beta` around an in-plane axis `psi`.
// After the tilt the flower "faces" the screen direction psi - PI/2.
function makeProjector(psi, beta) {
  const cp = Math.cos(psi)
  const sp = Math.sin(psi)
  const cb = Math.cos(beta)
  const sb = Math.sin(beta)
  return (p) => {
    const a = p[0] * cp + p[1] * sp
    const b = -p[0] * sp + p[1] * cp
    const b2 = b * cb - p[2] * sb
    const z2 = b * sb + p[2] * cb
    return [a * cp - b2 * sp, a * sp + b2 * cp, z2]
  }
}

function makeTepal(rng, R, theta, inner) {
  return {
    theta,
    inner,
    L: R * (inner ? 1.0 : 0.93) * (0.9 + rng() * 0.18),
    W: R * (inner ? 0.3 : 0.23) * (0.88 + rng() * 0.24),
    bend: (rng() - 0.5) * 0.3,
    curl: (rng() - 0.5) * 0.24,
    recurve: 0.1 + rng() * 0.24,
    twist: (rng() - 0.5) * 0.18,
    rA: 0.04 + rng() * 0.07,
    rF: 5 + rng() * 7,
    ph1: rng() * TAU,
    ph2: rng() * TAU,
    stripe: 0.15 + rng() * 0.09,
  }
}

// Point on a tepal in flower space. t: base (0) -> tip (1); s: edge (-1) -> edge (+1).
function tepalPoint(tp, R, t, s) {
  const u = R * 0.035 + tp.L * t * (1 - 0.08 * t * t)
  const vc = tp.L * (tp.bend * 0.5 * Math.sin(Math.PI * t) + tp.curl * t * t * t)
  const prof = widthProfile(t)
  const right = s >= 0
  const side = right ? 1 + tp.twist : 1 - tp.twist
  const ruffle = 1 + Math.sin(tp.rF * t * Math.PI + (right ? tp.ph1 : tp.ph2)) * tp.rA * smoothstep(0.15, 0.55, t)
  const v = vc + s * tp.W * prof * side * ruffle
  const back = Math.max(0, t - 0.5) / 0.5
  const z = R * (-0.3 * (1 - t) * (1 - t) - tp.recurve * back * back + 0.06 * s * s * prof)
  const ct = Math.cos(tp.theta)
  const st = Math.sin(tp.theta)
  return [u * ct - v * st, u * st + v * ct, z]
}

function frontColor(tp, t, a) {
  let col
  if (a < 0.45) col = mix(PAL.crimson, PAL.magenta, a / 0.45)
  else if (a < 0.74) col = mix(PAL.magenta, PAL.pink, (a - 0.45) / 0.29)
  else if (a < 0.9) col = mix(PAL.pink, PAL.blush, (a - 0.74) / 0.16)
  else col = mix(PAL.blush, PAL.white, (a - 0.9) / 0.1)
  col = mix(col, PAL.pink, smoothstep(0.78, 1, t) * 0.45 * (1 - a))
  const sw = tp.stripe * (1 - smoothstep(0.3, 0.72, t))
  if (a < sw) {
    const k = 1 - a / sw
    col = mix(col, mix(PAL.lime, PAL.yellowGreen, clamp(t / 0.7, 0, 1)), smoothstep(0.05, 0.65, k))
  }
  return mix(col, PAL.green, (1 - smoothstep(0.02, 0.13, t)) * 0.8)
}

function backColor(t, a) {
  let col = mix(PAL.backPink, PAL.backGreen, (1 - a) * (1 - smoothstep(0.15, 0.8, t)) * 0.85)
  col = mix(col, PAL.white, smoothstep(0.85, 1, a) * 0.6)
  return mix(col, PAL.green, (1 - smoothstep(0.02, 0.15, t)) * 0.7)
}

function hairColor(rng) {
  return mix(PAL.hairA, PAL.hairB, rng())
}

function buildFlower(rng, { R, beta, psi, spin, quality, dpr }) {
  const S = Math.ceil(R * 2.8)
  const sprite = new Sprite(S, S, dpr)
  const c = S / 2
  const P = makeProjector(psi, beta)

  const tepals = []
  for (let i = 0; i < 6; i++) {
    tepals.push(makeTepal(rng, R, spin + (i * TAU) / 6 + (rng() - 0.5) * 0.18, i % 2 === 1))
  }

  const proj = (tp, t, s) => P(tepalPoint(tp, R, t, s))
  const frame = (tp, t, s) => {
    const e = 0.012
    const dt0 = proj(tp, clamp(t + e, 0, 1), s)
    const dt1 = proj(tp, clamp(t - e, 0, 1), s)
    const ds0 = proj(tp, t, clamp(s + 0.04, -1, 1))
    const ds1 = proj(tp, t, clamp(s - 0.04, -1, 1))
    const n = cross(
      [dt0[0] - dt1[0], dt0[1] - dt1[1], dt0[2] - dt1[2]],
      [ds0[0] - ds1[0], ds0[1] - ds1[1], ds0[2] - ds1[2]]
    )
    const l = Math.hypot(n[0], n[1], n[2])
    return l < 1e-9 ? [0, 0, 1] : [n[0] / l, n[1] / l, n[2] / l]
  }
  const shadeOf = (n) => {
    const f = n[2] < 0 ? -1 : 1
    const lam = Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * f)
    return 0.58 + 0.55 * lam
  }

  // Painter's order: far tepals first; the outer whorl sits slightly behind.
  const order = tepals
    .map((tp) => ({ tp, z: proj(tp, 0.6, 0)[2] + (tp.inner ? 0.03 * R : 0) }))
    .sort((a, b) => a.z - b.z)
    .map((o) => o.tp)

  const unit = R / 200 // stroke sizes are tuned for R = 200
  const outlines = []
  const bodyCount = Math.round(1500 * quality)
  const spotCount = Math.round(230 * quality)
  const hairCount = Math.round(380 * quality)

  for (const tp of order) {
    // outline (both edges) for the base fill, glow and rim
    const edge = []
    for (let i = 0; i <= 40; i++) edge.push(proj(tp, i / 40, 1))
    for (let i = 40; i >= 0; i--) edge.push(proj(tp, i / 40, -1))
    outlines.push(edge.map((p) => [c + p[0], c + p[1]]))
    const midN = frame(tp, 0.5, 0)
    const facing = midN[2] >= 0
    const baseCol = scale3(facing ? [168, 18, 82] : [206, 136, 176], shadeOf(midN))

    sprite.fn((ctx, k) => {
      ctx.beginPath()
      edge.forEach((p, i) => (i ? ctx.lineTo(c + p[0], c + p[1]) : ctx.moveTo(c + p[0], c + p[1])))
      ctx.closePath()
      ctx.shadowColor = 'rgba(255, 70, 170, 0.5)'
      ctx.shadowBlur = R * 0.12 * k
      ctx.fillStyle = `rgb(${baseCol.map(Math.round).join(',')})`
      ctx.fill()
    }, 120)

    // body: short strokes following the veins (base -> tip)
    const body = new StrokeBatch()
    for (let i = 0; i < bodyCount; i++) {
      let t = rng()
      while (rng() > widthProfile(t) * 0.85 + 0.15) t = rng()
      t = clamp(t, 0.004, 0.996)
      const s = rng() * 2 - 1
      const a = Math.abs(s)
      const dl = ((0.02 + rng() * 0.045) * R) / tp.L
      const p0 = proj(tp, clamp(t - dl * 0.5, 0, 1), s)
      const p1 = proj(tp, clamp(t + dl * 0.5, 0, 1), s)
      const n = frame(tp, t, s)
      const col = n[2] >= 0 ? frontColor(tp, t, a) : backColor(t, a)
      const shade = shadeOf(n) * (0.86 + rng() * 0.28)
      const w = (1.1 + rng() * 1.6) * unit
      body.add(c + p0[0], c + p0[1], c + p1[0], c + p1[1], scale3(col, shade), 0.75 + rng() * 0.25, w)
    }
    sprite.batch(body)

    // dark crimson spots + a faint groove along the midrib (inner surface only)
    const spots = new StrokeBatch()
    for (let i = 0; i < spotCount; i++) {
      const t = 0.05 + Math.pow(rng(), 1.25) * 0.72
      const s = (rng() < 0.5 ? -1 : 1) * (0.06 + rng() * 0.74 * (1 - t * 0.35))
      const n = frame(tp, t, s)
      if (n[2] < 0) continue
      const r = (0.5 + Math.pow(rng(), 2.6) * 2.1) * unit
      const p0 = proj(tp, t, s)
      const p1 = proj(tp, clamp(t + (r * 1.4) / tp.L, 0, 1), s)
      spots.add(c + p0[0], c + p0[1], c + p1[0], c + p1[1], scale3(PAL.spot, 0.8 + rng() * 0.5), 0.7 + rng() * 0.3, r * 2)
    }
    for (let i = 0; i < 40 * quality; i++) {
      const t = 0.3 + rng() * 0.62
      const s = (rng() - 0.5) * 0.06
      if (frame(tp, t, s)[2] < 0) continue
      const p0 = proj(tp, t, s)
      const p1 = proj(tp, clamp(t + 0.04, 0, 1), s)
      spots.add(c + p0[0], c + p0[1], c + p1[0], c + p1[1], [112, 8, 46], 0.45, 1.6 * unit)
    }
    sprite.batch(spots)

    // bright lavender rim
    const rim = edge.filter((_, i) => {
      const k = i <= 40 ? i : 81 - i
      return k > 3
    })
    sprite.fn((ctx, k) => {
      ctx.beginPath()
      rim.forEach((p, i) => (i ? ctx.lineTo(c + p[0], c + p[1]) : ctx.moveTo(c + p[0], c + p[1])))
      ctx.lineJoin = 'round'
      ctx.shadowColor = 'rgba(225, 190, 255, 0.95)'
      ctx.shadowBlur = 5 * unit * k
      ctx.strokeStyle = 'rgba(248, 232, 255, 0.8)'
      ctx.lineWidth = 1.6 * unit
      ctx.stroke()
    }, 80)

    // fuzzy edge hairs
    const hairs = new StrokeBatch()
    for (let i = 0; i < hairCount; i++) {
      const t = i < hairCount * 0.88 ? 0.05 + rng() * 0.95 : 0.88 + rng() * 0.12
      const side = rng() < 0.5 ? -1 : 1
      const p = proj(tp, t, side)
      const q = proj(tp, t, side * 1.15)
      let dx = q[0] - p[0]
      let dy = q[1] - p[1]
      const dl = Math.hypot(dx, dy) || 1
      const ang = Math.atan2(dy / dl, dx / dl) + (rng() - 0.5) * 1.2
      dx = Math.cos(ang)
      dy = Math.sin(ang)
      const len = (1.5 + Math.pow(rng(), 2.2) * 10) * unit
      const sx = c + p[0] - dx * len * 0.3
      const sy = c + p[1] - dy * len * 0.3
      hairs.add(sx, sy, sx + dx * len, sy + dy * len, hairColor(rng), 0.35 + rng() * 0.6, (0.5 + rng() * 0.6) * unit)
    }
    sprite.batch(hairs)
  }

  // glowing lime throat
  const throat = P([0, 0, -0.22 * R])
  sprite.fn((ctx) => {
    const g = ctx.createRadialGradient(c + throat[0], c + throat[1], 0, c + throat[0], c + throat[1], R * 0.32)
    g.addColorStop(0, 'rgba(222, 240, 110, 0.75)')
    g.addColorStop(0.5, 'rgba(190, 220, 80, 0.25)')
    g.addColorStop(1, 'rgba(190, 220, 80, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(c + throat[0], c + throat[1], R * 0.32, 0, TAU)
    ctx.fill()
  }, 30)

  // stamens and pistil
  const filaments = new StrokeBatch()
  const anthers = []
  const addFilament = (angle, reach, zEnd, width, col, colDark) => {
    const p0 = [R * 0.03 * Math.cos(angle), R * 0.03 * Math.sin(angle), -0.28 * R]
    const p1 = [reach * 0.3 * Math.cos(angle), reach * 0.3 * Math.sin(angle), zEnd + 0.06 * R]
    const p2 = [reach * Math.cos(angle), reach * Math.sin(angle), zEnd]
    const pts = []
    for (let i = 0; i <= 18; i++) {
      const t = i / 18
      const m = 1 - t
      pts.push(
        P([
          m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0],
          m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1],
          m * m * p0[2] + 2 * m * t * p1[2] + t * t * p2[2],
        ])
      )
    }
    for (let pass = 0; pass < 4; pass++) {
      const jitter = pass === 0 ? 0 : (rng() - 0.5) * width * 0.9
      const pc = pass === 0 ? colDark : pass === 3 ? [236, 250, 170] : col
      const pw = pass === 0 ? width * 1.25 : pass === 3 ? width * 0.3 : width * 0.7
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        filaments.add(c + a[0] + jitter, c + a[1] - jitter, c + b[0] + jitter, c + b[1] - jitter, pc, pass === 3 ? 0.7 : 0.95, pw)
      }
    }
    const tip = pts[pts.length - 1]
    const prev = pts[pts.length - 3]
    return { x: c + tip[0], y: c + tip[1], dir: Math.atan2(tip[1] - prev[1], tip[0] - prev[0]) }
  }

  for (let j = 0; j < 6; j++) {
    const angle = spin + (j * TAU) / 6 + TAU / 12 + (rng() - 0.5) * 0.5
    const tip = addFilament(angle, R * (0.42 + rng() * 0.18), R * (0.1 + rng() * 0.14), 4.2 * unit, PAL.filament, PAL.filamentDark)
    anthers.push({ ...tip, rot: tip.dir + Math.PI / 2 + (rng() - 0.5) * 0.9, len: R * (0.11 + rng() * 0.04) })
  }
  const pistilAngle = spin + rng() * TAU
  const stigma = addFilament(pistilAngle, R * 0.52, R * 0.3, 5.2 * unit, [176, 214, 74], [104, 150, 40])
  sprite.batch(filaments)

  sprite.fn((ctx, k) => {
    for (const an of anthers) {
      ctx.save()
      ctx.translate(an.x, an.y)
      ctx.rotate(an.rot)
      ctx.shadowColor = 'rgba(240, 140, 60, 0.6)'
      ctx.shadowBlur = 4 * unit * k
      ctx.fillStyle = `rgb(${PAL.anther.join(',')})`
      ctx.beginPath()
      ctx.ellipse(0, 0, an.len * 0.5, an.len * 0.2, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    ctx.shadowColor = 'rgba(180, 230, 90, 0.7)'
    ctx.shadowBlur = 5 * unit * k
    ctx.fillStyle = `rgb(${PAL.stigma.join(',')})`
    for (let i = 0; i < 3; i++) {
      const a = stigma.dir + (i - 1) * 1.6
      ctx.beginPath()
      ctx.arc(stigma.x + Math.cos(a) * 3.6 * unit, stigma.y + Math.sin(a) * 3.6 * unit, 5 * unit, 0, TAU)
      ctx.fill()
    }
  }, 40)

  // pollen texture on the anthers
  const pollen = new StrokeBatch()
  for (const an of anthers) {
    const ca = Math.cos(an.rot)
    const sa = Math.sin(an.rot)
    for (let i = 0; i < 40 * quality; i++) {
      const u = (rng() - 0.5) * an.len * 0.9
      const v = (rng() - 0.5) * an.len * 0.34 * Math.sqrt(1 - Math.pow((2 * u) / an.len, 2))
      const x = an.x + u * ca - v * sa
      const y = an.y + u * sa + v * ca
      const col = mix(PAL.anther, PAL.antherLight, rng())
      pollen.add(x, y, x + ca * 1.2 * unit, y + sa * 1.2 * unit, col, 0.9, (1 + rng() * 1.4) * unit)
    }
  }
  sprite.batch(pollen)

  // the stem attaches behind the cup
  const back = P([0, 0, -0.36 * R])
  return { sprite, size: S, anchor: [back[0], back[1]], outlines }
}

// --------------------------------------------------------------- buds, leaves

function spindlePoint(len, width, bend, t, s) {
  const prof = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.62)), 0.9)
  return [len * t, len * bend * Math.sin(Math.PI * t) + s * width * prof]
}

function buildBud(rng, { R, open, quality, dpr }) {
  // the sprite is centred on the bud's base; the bud grows along +x (rotated at draw time)
  const S = Math.ceil(R * 2.3)
  const sprite = new Sprite(S, S, dpr)
  const c = S / 2
  const unit = R / 140
  const spread = 0.05 + open * 0.34
  const outlines = []
  const segs = [
    { off: -spread, w: 0.15, len: 0.95 },
    { off: spread, w: 0.15, len: 0.97 },
    { off: (rng() - 0.5) * 0.06, w: 0.19, len: 1 },
  ]
  for (const seg of segs) {
    const len = R * seg.len * (0.95 + rng() * 0.1)
    const width = R * seg.w * (1 + open * 0.4)
    const bend = (rng() - 0.5) * 0.12
    const ca = Math.cos(seg.off)
    const sa = Math.sin(seg.off)
    const at = (t, s) => {
      const p = spindlePoint(len, width, bend, t, s)
      return [c + p[0] * ca - p[1] * sa, c + p[0] * sa + p[1] * ca]
    }
    const edge = []
    for (let i = 0; i <= 30; i++) edge.push(at(i / 30, 1))
    for (let i = 30; i >= 0; i--) edge.push(at(i / 30, -1))
    outlines.push(edge)
    sprite.fn((ctx, k) => {
      ctx.beginPath()
      edge.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
      ctx.closePath()
      ctx.shadowColor = 'rgba(210, 160, 255, 0.45)'
      ctx.shadowBlur = R * 0.1 * k
      ctx.fillStyle = 'rgb(98, 140, 70)'
      ctx.fill()
    }, 60)
    const body = new StrokeBatch()
    for (let i = 0; i < 700 * quality; i++) {
      const t = clamp(Math.pow(rng(), 0.9), 0.01, 0.99)
      const s = rng() * 2 - 1
      const a = Math.abs(s)
      const dl = 0.05 + rng() * 0.06
      const p0 = at(clamp(t - dl / 2, 0, 1), s)
      const p1 = at(clamp(t + dl / 2, 0, 1), s)
      let col = t < 0.45 ? mix([72, 128, 52], [168, 204, 108], t / 0.45) : mix([168, 204, 108], [232, 182, 222], (t - 0.45) / 0.55)
      if (Math.abs(a - 0.45) < 0.06) col = scale3(col, 0.75) // seams
      col = mix(col, PAL.white, smoothstep(0.82, 1, a) * 0.5)
      const shade = (1.08 - 0.35 * Math.abs(s + 0.3)) * (0.86 + rng() * 0.28)
      body.add(p0[0], p0[1], p1[0], p1[1], scale3(col, shade), 0.85, (1.2 + rng() * 1.4) * unit)
    }
    sprite.batch(body)
    const hairs = new StrokeBatch()
    for (let i = 0; i < 140 * quality; i++) {
      const t = 0.08 + rng() * 0.92
      const side = rng() < 0.5 ? -1 : 1
      const p = at(t, side)
      const q = at(t, side * 1.2)
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (rng() - 0.5) * 1.3
      const len = (1.5 + Math.pow(rng(), 2) * 8) * unit
      hairs.add(p[0], p[1], p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len, hairColor(rng), 0.3 + rng() * 0.5, 0.7 * unit)
    }
    sprite.batch(hairs)
  }
  return { sprite, size: S, anchor: [0, 0], outlines }
}

function buildLeaf(rng, { len, width, quality, dpr }) {
  // anchored at its base: sprite-local (pad, h/2); the leaf points along +x
  const bend = (rng() - 0.5) * 0.25
  const pad = 6
  const w = len + pad * 2
  const h = width * 2 + Math.abs(bend) * len + pad * 2
  const sprite = new Sprite(w, h, dpr)
  const ox = pad
  const oy = h / 2
  const at = (t, s) => {
    const prof = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.7)), 0.85)
    return [ox + len * t, oy + len * bend * Math.sin(Math.PI * t * 0.9) * 0.5 + s * width * prof]
  }
  const edge = []
  for (let i = 0; i <= 30; i++) edge.push(at(i / 30, 1))
  for (let i = 30; i >= 0; i--) edge.push(at(i / 30, -1))
  sprite.fn((ctx) => {
    ctx.beginPath()
    edge.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
    ctx.closePath()
    ctx.fillStyle = 'rgb(24, 78, 40)'
    ctx.fill()
  }, 30)
  const body = new StrokeBatch()
  const unit = Math.max(0.6, width / 14)
  for (let i = 0; i < 380 * quality; i++) {
    const t = clamp(rng(), 0.01, 0.99)
    const s = rng() * 2 - 1
    const dl = 0.06 + rng() * 0.08
    const p0 = at(clamp(t - dl / 2, 0, 1), s)
    const p1 = at(clamp(t + dl / 2, 0, 1), s)
    let col = mix([26, 92, 44], [76, 148, 62], (1 - Math.abs(s)) * 0.6 + rng() * 0.4)
    if (Math.abs(s) < 0.08) col = [128, 186, 88]
    const shade = (s < 0 ? 1.12 : 0.85) * (0.85 + rng() * 0.3)
    body.add(p0[0], p0[1], p1[0], p1[1], scale3(col, shade), 0.85, (1 + rng() * 1.3) * unit)
  }
  sprite.batch(body)
  return { sprite, ox, oy }
}

// ------------------------------------------------------------ streak trails

// Grey brush streaks that smear sideways out of a flower's silhouette, as if
// the bloom had been dragged across the canvas. Built from the flower outline:
// for each row we find where the petals end and pull horizontal lines out of
// that edge, mostly towards the middle of the screen. The sprite is drawn
// behind the flower and never rotated, so the streaks always stay horizontal.
function buildTrail(rng, { outlines, size, rot, R, toward, quality }) {
  const ext = Math.ceil(R * 1.2)
  const TW = size + ext * 2
  const TH = size
  const c = size / 2

  // rasterise the silhouette (at its resting rotation) into a small mask
  const ms = 0.25
  const mw = Math.ceil(size * ms)
  const mask = document.createElement('canvas')
  mask.width = mw
  mask.height = mw
  const mc = mask.getContext('2d', { willReadFrequently: true })
  mc.scale(ms, ms)
  mc.translate(c, c)
  mc.rotate(rot)
  mc.translate(-c, -c)
  mc.fillStyle = '#000'
  for (const poly of outlines) {
    mc.beginPath()
    poly.forEach((p, i) => (i ? mc.lineTo(p[0], p[1]) : mc.moveTo(p[0], p[1])))
    mc.closePath()
    mc.fill()
  }
  const px = mc.getImageData(0, 0, mw, mw).data
  mask.width = 0
  const rows = []
  for (let y = 0; y < mw; y++) {
    let xl = -1
    let xr = -1
    for (let x = 0; x < mw; x++) {
      if (px[(y * mw + x) * 4 + 3] > 110) {
        if (xl < 0) xl = x
        xr = x
      }
    }
    if (xl >= 0) rows.push({ y: y / ms, l: xl / ms, r: (xr + 1) / ms })
  }

  const sprite = new Sprite(TW, TH, 1)
  if (!rows.length) return { sprite, w: TW, h: TH }
  const unit = R / 200
  const rowAt = (y) => {
    // nearest silhouette row to y (rows are 1 / ms px apart)
    let best = null
    let bd = Infinity
    for (const r of rows) {
      const d = Math.abs(r.y - y)
      if (d < bd) {
        bd = d
        best = r
      }
    }
    return bd <= 3 / ms ? best : null
  }
  const lines = []
  const addLine = (x0, x1, y, col, a, w, soft) => {
    // uneven alpha along the line, like a dry brush dragged sideways
    const stops = [0.06 + rng() * 0.08, 0.25 + rng() * 0.2, 0.5 + rng() * 0.2, 0.75 + rng() * 0.15]
    lines.push({
      x0,
      x1,
      y,
      dy: (rng() - 0.5) * Math.abs(x1 - x0) * 0.02,
      col: col.map(Math.round).join(','),
      stops: stops.map((t, i) => [t, i === 0 ? a : a * (rng() < 0.25 ? 0.08 : 0.35 + rng() * 0.65)]),
      w,
      soft,
    })
  }

  // streaks come in bands: a few parallel lines of similar tone and length,
  // separated by darker gaps
  const bands = Math.round(150 * quality)
  for (let b = 0; b < bands; b++) {
    const row = rows[Math.floor(rng() * rows.length)]
    const yc = row.y + rng() / ms
    const dir = rng() < 0.72 ? toward : -toward
    const bandH = (3 + rng() * 12) * unit
    const bandLen = R * (0.1 + Math.pow(rng(), 1.5) * 1.0)
    const bright = 105 + Math.pow(rng(), 0.6) * 140
    const n = 3 + Math.floor(rng() * 9)
    for (let j = 0; j < n; j++) {
      const y = yc + (rng() - 0.5) * bandH
      const r = rowAt(y)
      if (!r) continue
      const edgeX = ext + (dir > 0 ? r.r : r.l)
      const inset = R * (0.02 + rng() * 0.16)
      const len = bandLen * (0.5 + rng() * 0.7)
      const x0 = clamp(edgeX - dir * inset, 0, TW)
      const x1 = clamp(x0 + dir * (len + inset), 0, TW)
      const v = clamp(bright * (0.75 + rng() * 0.45), 60, 250)
      addLine(x0, x1, y, [v * 0.97, v * 0.95, Math.min(255, v * 1.05 + 8)], 0.3 + rng() * 0.6, (0.6 + Math.pow(rng(), 2) * 1.9) * unit, false)
    }
  }
  // a little soft haze under the bristles
  for (let i = 0; i < 40 * quality; i++) {
    const row = rows[Math.floor(rng() * rows.length)]
    const dir = rng() < 0.72 ? toward : -toward
    const x0 = clamp(ext + (dir > 0 ? row.r : row.l) - dir * R * 0.1, 0, TW)
    const x1 = clamp(x0 + dir * R * (0.2 + rng() * 0.6), 0, TW)
    addLine(x0, x1, row.y, [190, 184, 205], 0.05 + rng() * 0.06, (5 + rng() * 7) * unit, true)
  }
  // soft wide strokes first, then the crisp ones
  lines.sort((a, b) => b.soft - a.soft)
  for (let i = 0; i < lines.length; i += 60) {
    const chunk = lines.slice(i, i + 60)
    sprite.fn((ctx) => {
      ctx.lineCap = 'round'
      for (const l of chunk) {
        const g = ctx.createLinearGradient(l.x0, 0, l.x1, 0)
        g.addColorStop(0, `rgba(${l.col},0)`)
        for (const [t, a] of l.stops) g.addColorStop(t, `rgba(${l.col},${a.toFixed(3)})`)
        g.addColorStop(1, `rgba(${l.col},0)`)
        ctx.strokeStyle = g
        ctx.lineWidth = Math.max(0.5, l.w)
        ctx.beginPath()
        ctx.moveTo(l.x0, l.y)
        ctx.lineTo(l.x1, l.y + l.dy)
        ctx.stroke()
      }
    }, 60)
  }
  return { sprite, w: TW, h: TH }
}

// ------------------------------------------------------------------- layout

function compose(rng, W, H) {
  const mobile = W < 720
  const k = mobile ? clamp(W * 0.34, 95, 165) : clamp(Math.min(W * 0.145, H * 0.31), 125, 280)
  const face = (gamma) => gamma + Math.PI / 2 // tilt axis that makes a flower face `gamma`
  const plants = []

  const flower = (x, y, R, gamma, beta) => ({
    kind: 'flower',
    x,
    y,
    R,
    psi: face(gamma + (rng() - 0.5) * 0.5),
    beta,
    spin: rng() * TAU,
  })
  const bud = (x, y, R, angle, open) => ({ kind: 'bud', x, y, R, angle, open })

  if (mobile) {
    plants.push({
      base: [W * 0.97, H + k * 0.5],
      heads: [bud(W - k * 0.95, H * 0.5, k * 0.6, -2.2, 0.15), flower(W - k * 0.3, H * 0.8, k, Math.PI, 0.55)],
    })
    plants.push({
      base: [W * 0.02, H + k * 0.5],
      heads: [flower(k * 0.15, H * 0.17, k * 0.85, 0.2, 0.5), bud(k * 0.55, H * 0.55, k * 0.55, -1.2, 0.35)],
    })
  } else {
    plants.push({
      base: [W - k * 0.55, H + k * 0.5],
      heads: [
        bud(W - k * 1.55, H * 0.12 + k * 0.2, k * 0.62, -2.0, 0.05),
        bud(W - k * 0.05, H * 0.48, k * 0.7, -0.6, 0.45),
        flower(W - k * 0.25, H * 0.76, k * 0.82, Math.PI * 0.95, 0.65),
        flower(W - k * 0.85, H * 0.34, k, Math.PI * 1.1, 0.5),
      ],
    })
    plants.push({
      base: [k * 0.45, H + k * 0.5],
      heads: [
        bud(k * 1.25, H * 0.52, k * 0.6, -1.1, 0.25),
        flower(k * 0.05, H * 0.2, k * 0.8, 0.25, 0.55),
        flower(k * 0.6, H * 0.74, k * 0.95, -0.15, 0.6),
      ],
    })
  }
  return { plants, k, mobile }
}

// -------------------------------------------------------------------- scene

export function createLilyScene(canvas, { seed = 7, reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d')
  let W = 0
  let H = 0
  let dpr = 1
  let layoutW = 0
  let layoutH = 0
  let plants = []
  let heads = []
  let leaves = []
  let jobs = []
  let pollen = []
  let glow = null
  let t0 = performance.now()
  let last = t0
  let raf = 0
  let instant = reducedMotion
  const mouse = { x: -1e5, y: -1e5 }

  function sizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = window.innerWidth
    H = window.innerHeight
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }

  function releaseAll() {
    for (const h of heads) h.sprite.release()
    for (const l of leaves) l.sprite.release()
    for (const h of heads) h.trail.sprite.release()
    heads = []
    leaves = []
    jobs = []
  }

  function build() {
    releaseAll()
    const rng = mulberry32(seed)
    layoutW = W
    layoutH = H
    const { plants: spec, k, mobile } = compose(rng, W, H)
    const quality = mobile ? 0.6 : 1
    const sdpr = Math.min(dpr, 2)
    plants = spec.map((p) => ({ base: p.base, heads: [], leaves: [] }))

    spec.forEach((p, pi) => {
      const plant = plants[pi]
      p.heads.forEach((hs, hi) => {
        const built =
          hs.kind === 'flower'
            ? buildFlower(rng, { R: hs.R, beta: hs.beta, psi: hs.psi, spin: hs.spin, quality, dpr: sdpr })
            : buildBud(rng, { R: hs.R, open: hs.open, quality, dpr: sdpr })
        const head = {
          ...built,
          kind: hs.kind,
          R: hs.R,
          home: [hs.x, hs.y],
          rot0: hs.kind === 'bud' ? hs.angle : (rng() - 0.5) * 0.2,
          ax: 6 + hs.R * (0.06 + rng() * 0.05),
          ay: 4 + hs.R * (0.05 + rng() * 0.04),
          ar: 0.06 + rng() * 0.06,
          w: [0.22 + rng() * 0.18, 0.17 + rng() * 0.15, 0.09 + rng() * 0.08, 0.15 + rng() * 0.14],
          ph: [rng() * TAU, rng() * TAU, rng() * TAU, rng() * TAU],
          off: [0, 0, 0],
          vel: [0, 0, 0],
          bow: (rng() - 0.5) * 0.35,
          stemW: Math.max(2.2, hs.R * (hs.kind === 'bud' ? 0.024 : 0.032)),
          pos: [hs.x, hs.y],
          rot: 0,
          scale: 1,
        }
        const start = hs.kind === 'bud' ? 0.35 + hi * 0.15 : 0.55 + hi * 0.18
        const dur = hs.kind === 'bud' ? 1.4 : 2.6 + rng() * 0.5
        jobs.push({ sprite: head.sprite, start, dur, head })

        // grey streaks smeared out of the flower, mostly towards the screen centre
        const toward = hs.x < W / 2 ? 1 : -1
        const trail = buildTrail(rng, { outlines: built.outlines, size: built.size, rot: head.rot0, R: hs.R, toward, quality })
        head.trail = { ...trail, toward, pos: [hs.x, hs.y], ph: rng() * TAU, freq: 0.25 + rng() * 0.2 }
        jobs.push({ sprite: trail.sprite, start: start + dur * 0.4, dur: 2 })
        plant.heads.push(head)
        heads.push(head)

        // leaves along this stem
        const n = hs.kind === 'bud' ? 1 : 2 + Math.floor(rng() * 2)
        for (let i = 0; i < n; i++) {
          const leaf = buildLeaf(rng, {
            len: k * (0.5 + rng() * 0.35),
            width: k * (0.05 + rng() * 0.035),
            quality,
            dpr: sdpr,
          })
          const L = {
            ...leaf,
            head,
            t: 0.18 + (i / Math.max(1, n)) * 0.45 + rng() * 0.08,
            angle: (i % 2 ? 1 : -1) * (0.45 + rng() * 0.45),
            swayPh: rng() * TAU,
          }
          jobs.push({ sprite: leaf.sprite, start: 0.2 + L.t * 0.9, dur: 0.6, leaf: L })
          plant.leaves.push(L)
          leaves.push(L)
        }
      })
    })

    if (!glow) glow = makeGlow()
    pollen = Array.from({ length: mobile ? 16 : 34 }, () => ({
      x: rng() * W,
      y: rng() * H,
      r: 0.6 + rng() * 1.6,
      vy: -(4 + rng() * 10),
      ph: rng() * TAU,
      a: 0.35 + rng() * 0.5,
      warm: rng() < 0.75,
      dx: 0,
      dy: 0,
    }))
    t0 = performance.now()
  }

  function makeGlow() {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.25, 'rgba(255,255,255,0.55)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 32, 32)
    return c
  }

  // ------------------------------------------------------------ per frame

  function paintProgress(time) {
    const deadline = performance.now() + 10
    let budget = instant ? 1e9 : 16000
    for (const j of jobs) {
      if (j.sprite.finished) continue
      if (performance.now() > deadline || budget <= 0) break
      let target = j.sprite.total
      if (!instant) {
        if (time < j.start) continue
        target = Math.ceil(j.sprite.total * easeInOut(clamp((time - j.start) / j.dur, 0, 1)))
      }
      const need = Math.min(target - j.sprite.done, budget)
      if (need > 0) budget -= j.sprite.step(need)
    }
  }

  function updateHead(h, time, dt, sy) {
    const hx = h.home[0]
    const hy = h.home[1] * sy
    let ix = 0
    let iy = 0
    let ir = 0
    let breathe = 1
    if (!reducedMotion) {
      ix = h.ax * Math.sin(time * h.w[0] + h.ph[0]) + h.ax * 0.4 * Math.sin(time * h.w[2] + h.ph[2])
      iy = h.ay * Math.sin(time * h.w[1] + h.ph[1])
      ir = h.ar * Math.sin(time * h.w[3] + h.ph[3])
      breathe = 1 + 0.015 * Math.sin(time * h.w[2] * 1.7 + h.ph[1])

      // the cursor gently pushes flowers away (spring + damping)
      const dx = hx + ix + h.off[0] - mouse.x
      const dy = hy + iy + h.off[1] - mouse.y
      const d = Math.hypot(dx, dy)
      const reach = h.R * 1.3
      let fx = 0
      let fy = 0
      let fr = 0
      if (d < reach && d > 1) {
        const f = Math.pow(1 - d / reach, 2) * 900
        fx = (dx / d) * f
        fy = (dy / d) * f
        fr = (dx / d) * f * 0.0009
      }
      const kS = 6
      const kD = 3.2
      h.vel[0] += (-kS * h.off[0] - kD * h.vel[0] + fx) * dt
      h.vel[1] += (-kS * h.off[1] - kD * h.vel[1] + fy) * dt
      h.vel[2] += (-kS * h.off[2] - kD * h.vel[2] + fr) * dt
      h.off[0] += h.vel[0] * dt
      h.off[1] += h.vel[1] * dt
      h.off[2] += h.vel[2] * dt
    }
    const job = jobs.find((j) => j.head === h)
    const p = job ? clamp((time - job.start) / job.dur, 0, 1) : 1
    const bloom = instant ? 1 : 0.72 + 0.28 * easeOutCubic(p)
    h.pos = [hx + ix + h.off[0], hy + iy + h.off[1]]
    h.rot = h.rot0 + ir + h.off[2]
    h.scale = breathe * bloom
  }

  function attachPoint(h) {
    const c = Math.cos(h.rot)
    const s = Math.sin(h.rot)
    const a = h.anchor
    return [h.pos[0] + (a[0] * c - a[1] * s) * h.scale, h.pos[1] + (a[0] * s + a[1] * c) * h.scale]
  }

  function stemCurve(base, top, bow) {
    const dx = top[0] - base[0]
    const dy = top[1] - base[1]
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const c1 = [base[0] + dx * 0.3 + nx * bow * len, base[1] + dy * 0.3 + ny * bow * len]
    const c2 = [base[0] + dx * 0.72 + nx * bow * len * 0.6, base[1] + dy * 0.72 + ny * bow * len * 0.6]
    const pts = []
    for (let i = 0; i <= 32; i++) {
      const t = i / 32
      const m = 1 - t
      pts.push([
        m * m * m * base[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * top[0],
        m * m * m * base[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * top[1],
      ])
    }
    return pts
  }

  function strokePolyline(pts, upto, width0, width1, color, offset = 0) {
    const n = Math.max(2, Math.floor(upto * (pts.length - 1)) + 1)
    ctx.strokeStyle = color
    ctx.lineCap = 'round'
    for (let i = 1; i < n; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const l = Math.hypot(dx, dy) || 1
      const ox = (-dy / l) * offset
      const oy = (dx / l) * offset
      ctx.lineWidth = lerp(width0, width1, i / (pts.length - 1))
      ctx.beginPath()
      ctx.moveTo(a[0] + ox, a[1] + oy)
      ctx.lineTo(b[0] + ox, b[1] + oy)
      ctx.stroke()
    }
  }

  function drawStemAndLeaves(plant, time, sy) {
    const base = [plant.base[0], plant.base[1] * sy]
    for (const h of plant.heads) {
      const top = attachPoint(h)
      const pts = stemCurve(base, top, h.bow)
      h.stem = pts
      const grow = instant ? 1 : easeOutCubic(clamp(time / 1.4, 0, 1))
      const w = h.stemW
      strokePolyline(pts, grow, w * 1.5, w * 0.95, 'rgba(18, 62, 32, 0.95)')
      strokePolyline(pts, grow, w * 0.9, w * 0.55, 'rgba(46, 122, 58, 0.9)', -w * 0.18)
      strokePolyline(pts, grow, w * 0.25, w * 0.15, 'rgba(150, 210, 110, 0.55)', -w * 0.42)
    }
    for (const L of plant.leaves) {
      const pts = L.head.stem
      if (!pts || L.sprite.done === 0) continue
      const f = L.t * (pts.length - 1)
      const i = Math.floor(f)
      const a = pts[i]
      const b = pts[Math.min(i + 1, pts.length - 1)]
      const x = lerp(a[0], b[0], f - i)
      const y = lerp(a[1], b[1], f - i)
      const tangent = Math.atan2(b[1] - a[1], b[0] - a[0])
      const sway = reducedMotion ? 0 : 0.05 * Math.sin(time * 0.5 + L.swayPh)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(tangent + L.angle + sway)
      ctx.drawImage(L.sprite.canvas, -L.ox, -L.oy, L.sprite.w, L.sprite.h)
      ctx.restore()
    }
  }

  function drawHead(h) {
    if (h.sprite.done === 0) return
    ctx.save()
    ctx.translate(h.pos[0], h.pos[1])
    ctx.rotate(h.rot)
    ctx.scale(h.scale, h.scale)
    ctx.drawImage(h.sprite.canvas, -h.size / 2, -h.size / 2, h.size, h.size)
    ctx.restore()
  }

  function drawPollen(time, dt) {
    if (!glow) return
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const p of pollen) {
      if (!reducedMotion) {
        p.y += p.vy * dt
        p.x += Math.sin(time * 0.6 + p.ph) * 8 * dt
        const dx = p.x + p.dx - mouse.x
        const dy = p.y + p.dy - mouse.y
        const d = Math.hypot(dx, dy)
        if (d < 120 && d > 0.5) {
          p.dx += (dx / d) * (120 - d) * 2 * dt
          p.dy += (dy / d) * (120 - d) * 2 * dt
        }
        p.dx *= 0.97
        p.dy *= 0.97
        if (p.y < -20) {
          p.y = H + 20
          p.x = Math.random() * W
        }
      }
      const tw = 0.65 + 0.35 * Math.sin(time * 1.3 + p.ph * 3)
      const s = p.r * 7
      ctx.globalAlpha = p.a * tw * clamp(time / 2, 0, 1)
      ctx.drawImage(glow, p.x + p.dx - s / 2, p.y + p.dy - s / 2, s, s)
    }
    ctx.restore()
    // tint: draw warm core dots on top
    ctx.save()
    for (const p of pollen) {
      ctx.globalAlpha = p.a * clamp(time / 2, 0, 1)
      ctx.fillStyle = p.warm ? 'rgb(255, 196, 110)' : 'rgb(222, 190, 255)'
      ctx.beginPath()
      ctx.arc(p.x + p.dx, p.y + p.dy, p.r * 0.7, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  function drawTrail(h, time, dt) {
    const tr = h.trail
    if (!tr || tr.sprite.done === 0) return
    // the smear lags a little behind the flower, like a motion trail
    const follow = instant || reducedMotion ? 1 : Math.min(1, dt * 0.9)
    tr.pos[0] += (h.pos[0] - tr.pos[0]) * follow
    tr.pos[1] += (h.pos[1] - tr.pos[1]) * follow
    let flow = 0
    let stretch = 1
    let alpha = 0.92
    if (!reducedMotion) {
      flow = Math.sin(time * tr.freq + tr.ph) * h.R * 0.06 * tr.toward
      stretch = 1 + 0.08 * Math.sin(time * tr.freq * 1.37 + tr.ph * 2)
      alpha = 0.8 + 0.2 * Math.sin(time * 0.45 + tr.ph)
    }
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(tr.pos[0] + flow, tr.pos[1])
    ctx.scale(h.scale * stretch, h.scale)
    ctx.drawImage(tr.sprite.canvas, -tr.w / 2, -tr.h / 2, tr.w, tr.h)
    ctx.restore()
  }

  function render(now) {
    const time = (now - t0) / 1000
    const dt = clamp((now - last) / 1000, 0.001, 0.05)
    last = now
    paintProgress(time)
    const sy = H / layoutH

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    for (const h of heads) updateHead(h, time, dt, sy)
    for (const plant of plants) drawStemAndLeaves(plant, time, sy)
    for (const h of heads) drawTrail(h, time, dt)
    for (const plant of plants) for (const h of plant.heads) drawHead(h)
    drawPollen(time, dt)
  }

  function loop(now) {
    render(now)
    const painting = jobs.some((j) => !j.sprite.finished)
    if (!reducedMotion || painting) raf = requestAnimationFrame(loop)
  }

  // ------------------------------------------------------------ lifecycle

  let resizeTimer = 0
  function onResize() {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      const prevW = layoutW
      const prevH = layoutH
      sizeCanvas()
      // mobile URL bars change the height while scrolling: only rebuild on real changes
      if (Math.abs(W - prevW) > 2 || Math.abs(H - prevH) > prevH * 0.25) {
        instant = true
        build()
      }
      if (reducedMotion) {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(loop)
      }
    }, 150)
  }
  function onPointerMove(e) {
    mouse.x = e.clientX
    mouse.y = e.clientY
  }
  function onPointerLeave() {
    mouse.x = -1e5
    mouse.y = -1e5
  }

  sizeCanvas()
  build()
  window.addEventListener('resize', onResize)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('pointerleave', onPointerLeave)
  raf = requestAnimationFrame(loop)

  return {
    rebloom(newSeed) {
      seed = newSeed
      instant = reducedMotion
      build()
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(loop)
    },
    destroy() {
      cancelAnimationFrame(raf)
      clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerleave', onPointerLeave)
      releaseAll()
    },
  }
}
