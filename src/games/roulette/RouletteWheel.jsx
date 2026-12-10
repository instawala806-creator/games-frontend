import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { colorOf, WHEEL_ORDER } from './rules'
import { sfx } from '../slot/sound'

// Canvas roulette wheel. Purely visual: the winning number comes from the
// server, and the ball is steered so it settles in exactly that pocket.

const TAU = Math.PI * 2
const STEP = TAU / 37
const IDLE_SPEED = 0.25 // rad/s, the wheel never fully stops
const R = {
  rim: 1,
  track: 0.93,
  trackBall: 0.865,
  ring: 0.78, // outer edge of the number ring (rotating part starts here)
  ringIn: 0.64,
  pocketBall: 0.585,
  pocketIn: 0.52,
  cone: 0.5,
  turret: 0.16,
  ball: 0.036,
}
const POCKET_FILL = { red: '#b3303e', black: '#1b2b24', green: '#1e7a4f' }

const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3)
const wrap = (a) => ((a % TAU) + TAU) % TAU

function makeCanvas(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c
}

// Static, non-rotating parts: wooden bowl, ball track, diamonds.
function paintBowl(size) {
  const c = makeCanvas(size)
  const ctx = c.getContext('2d')
  const r = size / 2
  ctx.translate(r, r)

  let g = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r)
  g.addColorStop(0, '#2d1a10')
  g.addColorStop(0.75, '#1d1109')
  g.addColorStop(1, '#120a06')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r * R.rim, 0, TAU)
  ctx.fill()

  // Gold rim
  g = ctx.createLinearGradient(-r, -r, r, r)
  g.addColorStop(0, '#f7edd6')
  g.addColorStop(0.45, '#c08e3c')
  g.addColorStop(1, '#8a5e14')
  ctx.strokeStyle = g
  ctx.lineWidth = r * 0.035
  ctx.beginPath()
  ctx.arc(0, 0, r * (R.rim - 0.02), 0, TAU)
  ctx.stroke()

  // Ball track: glossy groove
  g = ctx.createRadialGradient(0, 0, r * R.ring, 0, 0, r * R.track)
  g.addColorStop(0, '#0f2a20')
  g.addColorStop(0.55, '#1c7f5d')
  g.addColorStop(1, '#0f2a20')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r * R.track, 0, TAU)
  ctx.arc(0, 0, r * R.ring, 0, TAU, true)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = r * 0.006
  ctx.beginPath()
  ctx.arc(0, 0, r * R.track, 0, TAU)
  ctx.stroke()

  // Diamond deflectors
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16
    ctx.save()
    ctx.rotate(a)
    ctx.translate(0, -r * 0.83)
    const dg = ctx.createLinearGradient(0, -r * 0.03, 0, r * 0.03)
    dg.addColorStop(0, '#fff8e1')
    dg.addColorStop(1, '#c08e3c')
    ctx.fillStyle = dg
    ctx.beginPath()
    ctx.moveTo(0, -r * 0.032)
    ctx.lineTo(r * 0.014, 0)
    ctx.lineTo(0, r * 0.032)
    ctx.lineTo(-r * 0.014, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  return c
}

// Rotating part: number ring, pockets with frets, cone and turret.
// Pocket i is centred at angle i*STEP, measured clockwise from 12 o'clock.
function paintRotor(size, fontFamily) {
  const c = makeCanvas(size)
  const ctx = c.getContext('2d')
  const r = size / 2
  ctx.translate(r, r)

  WHEEL_ORDER.forEach((n, i) => {
    const a0 = i * STEP - STEP / 2 - Math.PI / 2
    const a1 = a0 + STEP
    const fill = POCKET_FILL[colorOf(n)]
    // number segment
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(0, 0, r * R.ring, a0, a1)
    ctx.arc(0, 0, r * R.ringIn, a1, a0, true)
    ctx.closePath()
    ctx.fill()
    // pocket (darker)
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(0, 0, r * R.ringIn, a0, a1)
    ctx.arc(0, 0, r * R.pocketIn, a1, a0, true)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(10,4,40,0.38)'
    ctx.fill()
    // number
    ctx.save()
    ctx.rotate(i * STEP)
    ctx.fillStyle = '#ffffff'
    ctx.font = `800 ${Math.round(r * 0.085)}px ${fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(n), 0, -r * ((R.ring + R.ringIn) / 2))
    ctx.restore()
  })

  // Frets (gold separators)
  ctx.strokeStyle = '#d9b873'
  ctx.lineWidth = r * 0.008
  for (let i = 0; i < 37; i++) {
    const a = i * STEP - STEP / 2 - Math.PI / 2
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r * R.pocketIn, Math.sin(a) * r * R.pocketIn)
    ctx.lineTo(Math.cos(a) * r * R.ring, Math.sin(a) * r * R.ring)
    ctx.stroke()
  }
  for (const rad of [R.ring, R.ringIn, R.pocketIn]) {
    ctx.lineWidth = r * (rad === R.ringIn ? 0.006 : 0.012)
    ctx.beginPath()
    ctx.arc(0, 0, r * rad, 0, TAU)
    ctx.stroke()
  }

  // Cone
  let g = ctx.createRadialGradient(-r * 0.12, -r * 0.14, r * 0.05, 0, 0, r * R.cone)
  g.addColorStop(0, '#a3734a')
  g.addColorStop(0.55, '#533620')
  g.addColorStop(1, '#143526')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r * R.cone, 0, TAU)
  ctx.fill()
  // Spokes
  ctx.strokeStyle = 'rgba(255,230,160,0.55)'
  ctx.lineWidth = r * 0.012
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 4)
    ctx.beginPath()
    ctx.moveTo(0, -r * R.turret)
    ctx.lineTo(0, -r * (R.cone - 0.03))
    ctx.stroke()
    ctx.restore()
  }
  // Turret
  g = ctx.createRadialGradient(-r * 0.04, -r * 0.05, r * 0.01, 0, 0, r * R.turret)
  g.addColorStop(0, '#f7edd6')
  g.addColorStop(0.5, '#c08e3c')
  g.addColorStop(1, '#8a5e14')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r * R.turret, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#fff8e1'
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.04, 0, TAU)
  ctx.fill()
  return c
}

const RouletteWheel = forwardRef(function RouletteWheel({ initialNumber = null, className }, ref) {
  const canvasRef = useRef(null)
  const s = useRef({
    size: 0,
    bowl: null,
    rotor: null,
    wheel: Math.random() * TAU, // rotor angle
    speed: IDLE_SPEED,
    ball: initialNumber == null ? null : { rel: WHEEL_ORDER.indexOf(initialNumber) * STEP, radius: R.pocketBall },
    spin: null,
    highlight: initialNumber,
    highlightAt: 0,
  })

  // Expose the animation API.
  useImperativeHandle(ref, () => ({
    /** Spins and lands the ball on `number`. Resolves when it has settled. */
    spinTo(number, { duration = 6500 } = {}) {
      const st = s.current
      return new Promise((resolve) => {
        const target = WHEEL_ORDER.indexOf(number) * STEP
        const startRel = st.ball ? st.ball.rel : Math.random() * TAU
        // Ball travels against the wheel: whole laps plus the exact remainder.
        const laps = Math.max(5, Math.round(duration / 900))
        let delta = wrap(target - startRel) - laps * TAU
        st.spin = { t0: performance.now(), duration, startRel, delta, target, number, resolve, lastPocket: null, dropped: false }
        st.speed = 2.4
        st.highlight = null
        st.ball = { rel: startRel, radius: R.trackBall }
        sfx.ballLaunch()
        sfx.ballRoll(duration / 1000 * 0.6)
      })
    },
    finishNow() {
      const sp = s.current.spin
      if (sp) sp.t0 = performance.now() - sp.duration
    },
  }))

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const st = s.current
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif'

    const resize = () => {
      const css = canvas.clientWidth
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const px = Math.max(1, Math.round(css * dpr))
      if (px === st.size) return
      st.size = px
      canvas.width = canvas.height = px
      st.bowl = paintBowl(px)
      st.rotor = paintRotor(px, font)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    let raf = 0
    let last = performance.now()
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const sp = st.spin

      // Wheel speed eases back to idle.
      st.speed += (IDLE_SPEED - st.speed) * Math.min(1, dt * (sp ? 0.12 : 0.6))
      st.wheel = wrap(st.wheel + st.speed * dt)

      if (sp) {
        const u = Math.min(1, (now - sp.t0) / sp.duration)
        const e = easeOutCubic(u)
        st.ball.rel = sp.startRel + sp.delta * e
        // Radius: rides the track, then spirals into the pockets with bounces.
        const dropStart = 0.58
        if (u < dropStart) {
          st.ball.radius = R.trackBall
        } else {
          const v = Math.min(1, (u - dropStart) / (1 - dropStart))
          const settle = R.pocketBall + (R.trackBall - R.pocketBall) * Math.pow(1 - Math.min(1, v * 1.6), 2)
          const bounce = v < 0.75 ? Math.abs(Math.sin(v * Math.PI * 5)) * 0.05 * (1 - v / 0.75) : 0
          st.ball.radius = Math.min(R.trackBall, settle + bounce)
          if (!sp.dropped && v > 0.12) {
            sp.dropped = true
            sfx.ballDrop()
          }
          // Fret clicks while the ball skips over pockets.
          const pocket = Math.floor(wrap(st.ball.rel + STEP / 2) / STEP)
          if (pocket !== sp.lastPocket && st.ball.radius < R.ringIn + 0.05) {
            if (sp.lastPocket !== null) sfx.ballTick(1 - v)
            sp.lastPocket = pocket
          }
        }
        if (u >= 1) {
          st.ball.rel = sp.target
          st.ball.radius = R.pocketBall
          st.spin = null
          st.highlight = sp.number
          st.highlightAt = now
          sfx.ballDrop()
          sp.resolve()
        }
      }

      // ---- draw ----
      const size = st.size
      const r = size / 2
      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(st.bowl, 0, 0)
      ctx.save()
      ctx.translate(r, r)
      ctx.rotate(st.wheel)
      ctx.translate(-r, -r)
      ctx.drawImage(st.rotor, 0, 0)
      ctx.restore()

      // Winning pocket glow
      if (st.highlight != null && !st.spin) {
        const i = WHEEL_ORDER.indexOf(st.highlight)
        const a = st.wheel + i * STEP - Math.PI / 2
        const pulse = 0.55 + 0.45 * Math.sin((now - st.highlightAt) / 180)
        ctx.save()
        ctx.translate(r, r)
        ctx.strokeStyle = `rgba(255,210,74,${0.5 + 0.5 * pulse})`
        ctx.lineWidth = r * 0.03
        ctx.shadowColor = '#d9b873'
        ctx.shadowBlur = r * 0.08
        ctx.beginPath()
        ctx.arc(0, 0, r * R.ring - ctx.lineWidth / 2, a - STEP / 2, a + STEP / 2)
        ctx.arc(0, 0, r * R.pocketIn + ctx.lineWidth / 2, a + STEP / 2, a - STEP / 2, true)
        ctx.closePath()
        ctx.stroke()
        ctx.restore()
      }

      // Ball (absolute angle = wheel + relative)
      if (st.ball) {
        const a = st.wheel + st.ball.rel - Math.PI / 2
        const bx = r + Math.cos(a) * r * st.ball.radius
        const by = r + Math.sin(a) * r * st.ball.radius
        const br = r * R.ball
        ctx.fillStyle = 'rgba(10,4,40,0.35)'
        ctx.beginPath()
        ctx.arc(bx + br * 0.25, by + br * 0.3, br, 0, TAU)
        ctx.fill()
        const g = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.1, bx, by, br)
        g.addColorStop(0, '#ffffff')
        g.addColorStop(0.6, '#e9e4ff')
        g.addColorStop(1, '#9d93c9')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(bx, by, br, 0, TAU)
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  return <canvas ref={canvasRef} className={className} style={{ aspectRatio: '1 / 1', width: '100%' }} role="img" aria-label="Roulette wheel" />
})

export default RouletteWheel
