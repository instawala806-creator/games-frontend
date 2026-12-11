import { useEffect, useLayoutEffect, useRef } from 'react'
import { ONE, formatMultiplier, multiplierAt } from './crashMath'
import { cn } from '../../design/ui/cn'

// The climb, drawn sixty times a second from the server's take-off time and
// the published growth rate — not from a stream of positions. Nothing here
// decides anything: it only shows what the formula already says.
//
// Canvas for the whole scene, plain DOM for the big number, and both are
// written to inside the animation frame so React never re-renders at 60fps.

const BRASS = '#c08e3c'
const BRASS_LIGHT = '#f7edd6'
const RUBY = '#c04a5b'
const HAZE = 'rgba(169, 192, 178, 0.5)'

const pad = (w) => (w < 420 ? { left: 34, right: 14, top: 16, bottom: 22 } : { left: 46, right: 24, top: 20, bottom: 26 })

/** Pleasant round numbers for the multiplier axis, given how high it reaches. */
function yTicks(maxHundredths) {
  const span = maxHundredths / ONE
  const step = span <= 2.5 ? 0.5 : span <= 6 ? 1 : span <= 15 ? 2.5 : span <= 40 ? 10 : span <= 120 ? 25 : 100
  const out = []
  for (let v = step; v * ONE <= maxHundredths; v += step) out.push(Math.round(v * ONE))
  return out
}

/** A fixed sky, so the stars don't dance about between frames or reloads. */
function makeSky() {
  let s = 20240413
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const stars = Array.from({ length: 70 }, () => ({
    x: rnd(),
    y: rnd(),
    r: 0.4 + rnd() * 1.1,
    a: 0.25 + rnd() * 0.5,
    tw: 0.4 + rnd() * 2.2,
    depth: 0.25 + rnd() * 0.75,
  }))
  // High thin cirrus rather than cotton-wool clouds: at this altitude the
  // sky should read as motion, not as weather.
  const wisps = Array.from({ length: 7 }, () => ({
    x: rnd(),
    y: 0.08 + rnd() * 0.78,
    w: 110 + rnd() * 190,
    h: 1.6 + rnd() * 2.6,
    speed: 9 + rnd() * 22,
    a: 0.05 + rnd() * 0.06,
  }))
  return { stars, wisps }
}
const SKY = makeSky()

/** A single-engine plane, nose pointing along +x, drawn around its own centre. */
function drawPlane(ctx, { x, y, angle, scale, t, ghost }) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale, scale)
  if (ghost) ctx.globalAlpha = ghost

  // propeller disc — two blurred arcs that swap so it reads as spinning
  const blur = (t * 0.045) % 1
  ctx.strokeStyle = 'rgba(247, 237, 214, 0.42)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(17, 0, 1.6, 10 * (0.55 + 0.45 * Math.abs(Math.sin(blur * Math.PI))), 0, 0, Math.PI * 2)
  ctx.stroke()

  // low wing, swept back and down
  ctx.fillStyle = '#9a6b2c'
  ctx.beginPath()
  ctx.moveTo(4, 1)
  ctx.lineTo(-9, 11)
  ctx.lineTo(-3, 11)
  ctx.lineTo(7, 2)
  ctx.closePath()
  ctx.fill()

  // tail fin
  ctx.fillStyle = '#b07f33'
  ctx.beginPath()
  ctx.moveTo(-10, -2)
  ctx.lineTo(-16, -12)
  ctx.lineTo(-11, -12)
  ctx.lineTo(-6, -2)
  ctx.closePath()
  ctx.fill()

  // tailplane
  ctx.beginPath()
  ctx.moveTo(-11, 0)
  ctx.lineTo(-19, -4)
  ctx.lineTo(-19, -1)
  ctx.lineTo(-11, 2)
  ctx.closePath()
  ctx.fill()

  // fuselage
  const body = ctx.createLinearGradient(0, -6, 0, 7)
  body.addColorStop(0, '#fdf6e6')
  body.addColorStop(0.55, '#e4c98f')
  body.addColorStop(1, '#a9793a')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.moveTo(17, 0)
  ctx.quadraticCurveTo(12, -5.5, 2, -5.5)
  ctx.lineTo(-9, -4)
  ctx.lineTo(-17, -1.4)
  ctx.lineTo(-17, 1.6)
  ctx.lineTo(-8, 4)
  ctx.quadraticCurveTo(6, 6, 17, 0)
  ctx.closePath()
  ctx.fill()

  // cockpit glass
  ctx.fillStyle = 'rgba(28, 127, 93, 0.85)'
  ctx.beginPath()
  ctx.ellipse(6.5, -3.4, 3.6, 1.9, -0.12, 0, Math.PI * 2)
  ctx.fill()

  // spinner
  ctx.fillStyle = '#5a3c14'
  ctx.beginPath()
  ctx.ellipse(16.4, 0, 1.5, 2.4, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

export default function CrashCurve({ phase, startedAt, growthRate, clockOffset, crashPoint, className, onMultiplier }) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const valueRef = useRef(null)
  const state = useRef({ phase, startedAt, growthRate, clockOffset, crashPoint, onMultiplier })
  useLayoutEffect(() => {
    state.current = { phase, startedAt, growthRate, clockOffset, crashPoint, onMultiplier }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    const ctx = canvas.getContext('2d')
    let frame = 0
    let size = { w: 0, h: 0 }
    let lastReport = 0
    let reported = -1
    let bustAt = 0
    let wasBusted = false
    const t0 = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rect = wrap.getBoundingClientRect()
      size = { w: Math.max(1, Math.round(rect.width)), h: Math.max(1, Math.round(rect.height)) }
      canvas.width = size.w * dpr
      canvas.height = size.h * dpr
      canvas.style.width = `${size.w}px`
      canvas.style.height = `${size.h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(wrap)
    resize()

    const draw = () => {
      frame = requestAnimationFrame(draw)
      const s = state.current
      const { w, h } = size
      const PAD = pad(w)
      const plotW = w - PAD.left - PAD.right
      const plotH = h - PAD.top - PAD.bottom
      if (plotW <= 10 || plotH <= 10) return

      const t = performance.now() - t0
      const flying = s.phase === 'running'
      const busted = s.phase === 'crashed'
      if (busted && !wasBusted) bustAt = t
      wasBusted = busted
      const elapsed = s.startedAt ? Math.max(0, Date.now() + s.clockOffset - s.startedAt) : 0

      // While flying the curve follows the clock; once it busts it freezes at
      // the crash point, which is the only number that ever paid anyone.
      let current = ONE
      let span = 0
      if (busted && s.crashPoint) {
        current = s.crashPoint
        span = Math.max(1, (1000 * Math.log(current / ONE)) / s.growthRate)
      } else if (flying) {
        current = multiplierAt(elapsed, s.growthRate)
        span = elapsed
      }

      // The view opens out as the climb goes on, so the head stays in frame.
      const xMax = Math.max(5000, span * 1.12)
      const yMax = Math.max(200, current * 1.18)
      const X = (ms) => PAD.left + (ms / xMax) * plotW
      const Y = (m) => PAD.top + plotH - ((m - ONE) / (yMax - ONE)) * plotH
      const floor = PAD.top + plotH

      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.beginPath()
      ctx.rect(PAD.left, PAD.top - 6, plotW + PAD.right, plotH + 6)
      ctx.clip()

      // ── sky ────────────────────────────────────────────────────────────
      // Glow over the runway, so the frame has a light source.
      const dawn = ctx.createRadialGradient(PAD.left + plotW * 0.1, floor, 4, PAD.left + plotW * 0.1, floor, plotH * 1.25)
      dawn.addColorStop(0, 'rgba(192, 142, 60, 0.17)')
      dawn.addColorStop(0.45, 'rgba(28, 127, 93, 0.07)')
      dawn.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = dawn
      ctx.fillRect(PAD.left, PAD.top, plotW, plotH)

      // Stars drift back as the viewport widens: the scene reads as travel.
      const drift = (span / 1000) * 9
      for (const st of SKY.stars) {
        const x = PAD.left + (((st.x * plotW - drift * st.depth) % plotW) + plotW) % plotW
        const y = PAD.top + st.y * plotH * 0.92
        ctx.globalAlpha = st.a * (0.55 + 0.45 * Math.sin(t / 420 * st.tw + st.x * 9))
        ctx.fillStyle = '#e9f2ec'
        ctx.beginPath()
        ctx.arc(x, y, st.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      for (const c of SKY.wisps) {
        const loop = plotW + c.w * 2
        const x = PAD.left - c.w + ((((c.x * loop - (t / 1000) * c.speed - drift * 0.6) % loop) + loop) % loop)
        const y = PAD.top + c.y * plotH * 0.86
        const g = ctx.createLinearGradient(x, 0, x + c.w, 0)
        g.addColorStop(0, 'rgba(206, 228, 216, 0)')
        g.addColorStop(0.5, `rgba(206, 228, 216, ${c.a})`)
        g.addColorStop(1, 'rgba(206, 228, 216, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.ellipse(x + c.w / 2, y, c.w / 2, c.h, 0, 0, Math.PI * 2)
        ctx.fill()
      }

      // ── grid ───────────────────────────────────────────────────────────
      ctx.lineWidth = 1
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.strokeStyle = 'rgba(163, 115, 74, 0.15)'
      for (const tick of yTicks(yMax)) {
        const y = Y(tick)
        if (y < PAD.top - 1) continue
        ctx.beginPath()
        ctx.moveTo(PAD.left, y)
        ctx.lineTo(w - PAD.right, y)
        ctx.stroke()
      }
      const secs = Math.max(1, Math.round(xMax / 1000 / 4))
      for (let ti = secs; ti * 1000 <= xMax; ti += secs) {
        const x = X(ti * 1000)
        ctx.beginPath()
        ctx.moveTo(x, PAD.top)
        ctx.lineTo(x, floor)
        ctx.stroke()
      }

      // runway: a dashed strip the plane leaves from
      ctx.strokeStyle = 'rgba(217, 184, 115, 0.5)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(PAD.left, floor)
      ctx.lineTo(w - PAD.right, floor)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(217, 184, 115, 0.22)'
      ctx.lineWidth = 2
      ctx.setLineDash([10, 12])
      ctx.lineDashOffset = -((t / 1000) * 26) % 22
      ctx.beginPath()
      ctx.moveTo(PAD.left, floor + 5)
      ctx.lineTo(w - PAD.right, floor + 5)
      ctx.stroke()
      ctx.setLineDash([])

      // ── the climb ──────────────────────────────────────────────────────
      let head = null
      let headAngle = 0
      if (span > 0) {
        const steps = Math.max(24, Math.round(plotW / 3))
        const points = []
        for (let i = 0; i <= steps; i++) {
          const ms = (span * i) / steps
          const m = Math.min(current, multiplierAt(ms, s.growthRate))
          points.push([X(ms), Y(m)])
        }

        const fill = ctx.createLinearGradient(0, PAD.top, 0, floor)
        fill.addColorStop(0, busted ? 'rgba(192, 74, 91, 0.3)' : 'rgba(224, 164, 88, 0.34)')
        fill.addColorStop(1, busted ? 'rgba(192, 74, 91, 0)' : 'rgba(192, 142, 60, 0)')
        ctx.beginPath()
        ctx.moveTo(points[0][0], floor)
        for (const [x, y] of points) ctx.lineTo(x, y)
        ctx.lineTo(points.at(-1)[0], floor)
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()

        const trace = () => {
          ctx.beginPath()
          for (const [i, [x, y]] of points.entries()) (i ? ctx.lineTo : ctx.moveTo).call(ctx, x, y)
          ctx.stroke()
        }
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        // a wide soft halo under a crisp line reads as a lit vapour trail
        ctx.strokeStyle = busted ? RUBY : BRASS
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 12
        trace()
        ctx.globalAlpha = 0.6
        ctx.lineWidth = 6
        trace()
        ctx.globalAlpha = 1
        ctx.lineWidth = 2.6
        const line = ctx.createLinearGradient(points[0][0], floor, points.at(-1)[0], points.at(-1)[1])
        line.addColorStop(0, busted ? '#8e3341' : '#a3734a')
        line.addColorStop(1, busted ? RUBY : BRASS_LIGHT)
        ctx.strokeStyle = line
        trace()

        head = points.at(-1)
        const prev = points.at(-2) ?? head
        headAngle = Math.atan2(head[1] - prev[1], head[0] - prev[0])
      }

      // ── the plane ──────────────────────────────────────────────────────
      const bob = Math.sin(t / 260) * 1.6
      const planeScale = Math.max(1.15, Math.min(1.75, plotW / 480))
      if (busted && head) {
        // It leaves: the curve stays frozen, the plane flies out of frame.
        const gone = Math.min(1, (t - bustAt) / 1100)
        const ease = gone * gone
        drawPlane(ctx, {
          x: head[0] + ease * (plotW * 0.75),
          y: head[1] - ease * (plotH * 0.55),
          angle: -0.42,
          scale: planeScale * (1 - gone * 0.35),
          t,
          ghost: Math.max(0, 1 - gone * 1.15),
        })
      } else if (flying && head) {
        drawPlane(ctx, { x: head[0], y: head[1] + bob * 0.3, angle: headAngle, scale: planeScale, t })
      } else {
        // Waiting for take-off: idling on the runway.
        drawPlane(ctx, { x: PAD.left + 30, y: floor - 11 + bob, angle: -0.06, scale: planeScale * 0.9, t })
      }

      ctx.restore()

      // axis labels sit outside the clipped plot
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = HAZE
      ctx.textAlign = 'right'
      for (const tick of yTicks(yMax)) {
        const y = Y(tick)
        if (y < PAD.top - 1) continue
        ctx.fillText(`${formatMultiplier(tick)}×`, PAD.left - 7, y)
      }
      ctx.textAlign = 'center'
      for (let ti = secs; ti * 1000 <= xMax; ti += secs) {
        const x = X(ti * 1000)
        if (x > w - PAD.right - 8) continue // would run off the frame
        ctx.fillText(`${ti}s`, x, h - PAD.bottom / 2)
      }

      // the readout, written straight to the DOM
      const node = valueRef.current
      if (node) {
        const shown = busted ? s.crashPoint ?? ONE : flying ? current : ONE
        const text = `${formatMultiplier(shown)}×`
        if (node.textContent !== text) node.textContent = text
      }

      // the page only needs a rough figure, for the cash-out button labels
      const nowMs = performance.now()
      if (s.onMultiplier && current !== reported && nowMs - lastReport > 90) {
        lastReport = nowMs
        reported = current
        s.onMultiplier(current)
      }
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  const busted = phase === 'crashed'
  return (
    <div ref={wrapRef} className={cn('relative isolate overflow-hidden', className)}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="text-center">
          <p
            ref={valueRef}
            className={cn(
              'font-display font-black tabular-nums leading-none drop-shadow-[0_6px_26px_rgb(4_14_10/0.9)]',
              'text-[clamp(2.75rem,11vw,5.5rem)]',
              busted ? 'text-ruby' : 'text-gold-shimmer',
            )}
          >
            1.00×
          </p>
          <p
            className={cn(
              'mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.34em] transition-opacity duration-200',
              busted ? 'text-ruby opacity-100' : 'opacity-0',
            )}
            aria-live="polite"
          >
            Flew away
          </p>
        </div>
      </div>
    </div>
  )
}
