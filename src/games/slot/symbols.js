// Original symbol artwork, drawn with the Canvas 2D API into textures at
// runtime (no image files). Each painter draws in a 100x100 unit space.

const DISPLAY_FONT = '"Cinzel Variable", Georgia, serif'

function radial(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  stops.forEach(([o, c]) => g.addColorStop(o, c))
  return g
}
function linear(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  stops.forEach(([o, c]) => g.addColorStop(o, c))
  return g
}
function sparkle(ctx, x, y, r, color = '#ffffff') {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
  ctx.restore()
}
function leaf(ctx, x, y, w, h, angle) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = linear(ctx, 0, -h, 0, h, [[0, '#9dff8a'], [1, '#1f9a3a']])
  ctx.strokeStyle = '#13662a'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(w * 0.5, -h, w, 0)
  ctx.quadraticCurveTo(w * 0.5, h, 0, 0)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(w * 0.85, 0)
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.stroke()
  ctx.restore()
}

const painters = {
  cherry(ctx) {
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#2f8f3a'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(32, 58)
    ctx.quadraticCurveTo(38, 30, 58, 16)
    ctx.moveTo(66, 62)
    ctx.quadraticCurveTo(64, 34, 58, 16)
    ctx.stroke()
    leaf(ctx, 58, 17, 26, 9, -0.35)
    for (const [x, y] of [[32, 68], [66, 72]]) {
      ctx.fillStyle = radial(ctx, x, y, 19, [[0, '#ffb3c6'], [0.35, '#ff2d63'], [1, '#8a0a2c']])
      ctx.strokeStyle = '#6d0623'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      ctx.beginPath()
      ctx.ellipse(x - 7, y - 7, 5, 3.2, -0.6, 0, Math.PI * 2)
      ctx.fill()
    }
  },

  lemon(ctx) {
    ctx.save()
    ctx.translate(50, 56)
    ctx.rotate(-0.35)
    ctx.fillStyle = radial(ctx, 0, 0, 38, [[0, '#fffbd0'], [0.45, '#ffe03a'], [1, '#d99a00']])
    ctx.strokeStyle = '#a86f00'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(-40, 0)
    ctx.bezierCurveTo(-34, -30, 34, -30, 40, 0)
    ctx.bezierCurveTo(34, 30, -34, 30, -40, 0)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.beginPath()
    ctx.ellipse(-10, -11, 13, 4.5, -0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(168,111,0,0.35)'
    for (const [x, y] of [[8, 6], [16, -2], [-4, 10], [22, 8]]) {
      ctx.beginPath()
      ctx.arc(x, y, 1.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    leaf(ctx, 74, 36, 20, 7, -0.9)
  },

  grape(ctx) {
    ctx.strokeStyle = '#6b3d12'
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(50, 26)
    ctx.quadraticCurveTo(52, 16, 60, 12)
    ctx.stroke()
    leaf(ctx, 52, 22, 24, 9, -2.6)
    const berries = [
      [34, 38], [50, 36], [66, 38],
      [26, 54], [42, 53], [58, 53], [74, 54],
      [34, 69], [50, 69], [66, 69],
      [42, 83], [58, 83],
    ]
    for (const [x, y] of berries) {
      ctx.fillStyle = radial(ctx, x, y, 10, [[0, '#e9c9ff'], [0.4, '#9a4dff'], [1, '#3d0f8a']])
      ctx.strokeStyle = '#2e0a6b'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(x, y, 9.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.beginPath()
      ctx.arc(x - 3, y - 3.5, 2, 0, Math.PI * 2)
      ctx.fill()
    }
  },

  bell(ctx) {
    ctx.fillStyle = linear(ctx, 40, 10, 60, 24, [[0, '#ffe9a8'], [1, '#c8932a']])
    ctx.beginPath()
    ctx.arc(50, 15, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = linear(ctx, 16, 0, 84, 0, [[0, '#8a5e14'], [0.3, '#ffe9a8'], [0.55, '#f4cd72'], [1, '#7a5312']])
    ctx.strokeStyle = '#6f4c10'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(50, 20)
    ctx.bezierCurveTo(29, 20, 27, 40, 26, 58)
    ctx.quadraticCurveTo(24, 68, 14, 74)
    ctx.lineTo(86, 74)
    ctx.quadraticCurveTo(76, 68, 74, 58)
    ctx.bezierCurveTo(73, 40, 71, 20, 50, 20)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = linear(ctx, 12, 0, 88, 0, [[0, '#7a5312'], [0.4, '#ffd86b'], [1, '#6f4c10']])
    ctx.beginPath()
    ctx.roundRect(12, 72, 76, 9, 4)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = linear(ctx, 0, 80, 0, 94, [[0, '#ffe9a8'], [1, '#a1721b']])
    ctx.beginPath()
    ctx.arc(50, 87, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(38, 30)
    ctx.quadraticCurveTo(33, 44, 33, 60)
    ctx.stroke()
  },

  seven(ctx) {
    ctx.font = `900 96px ${DISPLAY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#5a2a00'
    ctx.lineWidth = 12
    ctx.strokeText('7', 50, 56)
    ctx.strokeStyle = linear(ctx, 0, 10, 0, 95, [[0, '#fff3d1'], [0.5, '#e4b246'], [1, '#8a5e14']])
    ctx.lineWidth = 7
    ctx.strokeText('7', 50, 56)
    ctx.fillStyle = linear(ctx, 0, 14, 0, 96, [[0, '#ff7a96'], [0.45, '#ff1f55'], [1, '#9a0b33']])
    ctx.fillText('7', 50, 56)
    sparkle(ctx, 75, 22, 7)
  },

  wild(ctx) {
    ctx.fillStyle = linear(ctx, 6, 20, 94, 80, [[0, '#ff4fb4'], [0.5, '#9a4dff'], [1, '#3ef0ff']])
    ctx.strokeStyle = linear(ctx, 0, 18, 0, 82, [[0, '#fff3d1'], [0.5, '#e4b246'], [1, '#8a5e14']])
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(6, 22, 88, 56, 14)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.beginPath()
    ctx.roundRect(10, 26, 80, 20, 10)
    ctx.fill()
    ctx.font = `900 30px ${DISPLAY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#2b1696'
    ctx.lineWidth = 6
    ctx.strokeText('WILD', 50, 52)
    ctx.fillStyle = '#ffffff'
    ctx.fillText('WILD', 50, 52)
    sparkle(ctx, 14, 20, 7, '#fff3d1')
    sparkle(ctx, 88, 80, 6, '#fff3d1')
  },

  diamond(ctx) {
    const pts = [[18, 38], [34, 18], [66, 18], [82, 38], [50, 86]]
    ctx.fillStyle = linear(ctx, 20, 15, 80, 85, [[0, '#f0feff'], [0.4, '#3ef0ff'], [1, '#2443c4']])
    ctx.strokeStyle = '#1d3a9e'
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.moveTo(34, 18)
    ctx.lineTo(50, 18)
    ctx.lineTo(42, 38)
    ctx.lineTo(18, 38)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(240,254,255,0.85)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(18, 38); ctx.lineTo(82, 38)
    ctx.moveTo(34, 18); ctx.lineTo(42, 38); ctx.lineTo(50, 86)
    ctx.moveTo(66, 18); ctx.lineTo(58, 38); ctx.lineTo(50, 86)
    ctx.moveTo(50, 18); ctx.lineTo(42, 38)
    ctx.moveTo(50, 18); ctx.lineTo(58, 38)
    ctx.stroke()
    sparkle(ctx, 78, 16, 8)
    sparkle(ctx, 24, 62, 4)
  },
}

/** Draws every symbol to a square canvas of `size` px and returns {key: canvas}. */
export function paintSymbols(size) {
  const out = {}
  for (const [name, paint] of Object.entries(painters)) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.scale(size / 100, size / 100)
    // soft drop shadow under every symbol
    ctx.shadowColor = 'rgba(43, 22, 150, 0.35)'
    ctx.shadowBlur = 4
    ctx.shadowOffsetY = 2
    paint(ctx)
    out[name] = canvas
  }
  return out
}

export function paintCoin(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  ctx.fillStyle = radial(ctx, r, r, r, [[0, '#fff3d1'], [0.5, '#f4cd72'], [1, '#8a5e14']])
  ctx.beginPath()
  ctx.arc(r, r, r - 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#a1721b'
  ctx.lineWidth = size * 0.07
  ctx.beginPath()
  ctx.arc(r, r, r * 0.68, 0, Math.PI * 2)
  ctx.stroke()
  return c
}

export function paintSpark(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,240,200,0.8)')
  g.addColorStop(1, 'rgba(255,200,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return c
}

export const DISPLAY_FONT_FAMILY = DISPLAY_FONT
