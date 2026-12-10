import Phaser from 'phaser'
import { paintCoin, paintSpark, paintSymbols, DISPLAY_FONT_FAMILY } from './symbols'
import { sfx } from './sound'

// ---------------------------------------------------------------------------
// Layout (internal resolution; Phaser scales the canvas to fit its container)
// ---------------------------------------------------------------------------
export const REELS = 5
export const ROWS = 3
const CELL = 260
const GAP = 22
const SIDE = 76 // room for payline markers
const TOP = 84 // marquee lights
const BOTTOM = 70 // win info strip
export const WIDTH = REELS * CELL + (REELS - 1) * GAP + SIDE * 2
export const HEIGHT = TOP + ROWS * CELL + BOTTOM
const SYMBOL_TEX = 256
const SYMBOL_SCALE = 222 / SYMBOL_TEX

const SPIN_SPEED = 17 // cells per second at full speed

// Round timing. Turbo shortens everything; a quick stop (tapping Spin again
// while the reels turn) lands every reel at once as soon as the result is in.
const TIMING = {
  normal: { minSpin: 520, stagger: 170, anticipation: 520, stopMs: 430, countSmall: 650, countBigBase: 1100, holdSmall: 700, holdBig: 1300 },
  turbo: { minSpin: 220, stagger: 60, anticipation: 200, stopMs: 260, countSmall: 300, countBigBase: 600, holdSmall: 350, holdBig: 800 },
  quick: { minSpin: 0, stagger: 0, anticipation: 0, stopMs: 200, countSmall: 250, countBigBase: 500, holdSmall: 300, holdBig: 700 },
}

// Ten payline colours: distinct enough to tell apart, warm enough for the room.
export const LINE_COLORS = [0xd9b873, 0xc04a5b, 0x52b07e, 0x4ca09e, 0xe0a458, 0xcba47b, 0xf0e2c0, 0x9bb86a, 0xd4794f, 0x7fa8c9]
const css = (n) => `#${n.toString(16).padStart(6, '0')}`

const reelX = (i) => SIDE + i * (CELL + GAP)
const cellCenter = (row, reel) => ({ x: reelX(reel) + CELL / 2, y: TOP + row * CELL + CELL / 2 })

// ---------------------------------------------------------------------------
// A reel is an endless "tape" of symbols. `pos` (in cells) scrolls the tape
// downwards; the symbol at tape index i is drawn at y = (i + pos) * CELL.
// To stop, the final column is written onto the tape a few cells above the
// window and `pos` is tweened to bring it exactly into view.
// ---------------------------------------------------------------------------
class Reel {
  constructor(scene, index, symbols) {
    this.scene = scene
    this.index = index
    this.symbols = symbols
    this.tape = new Map()
    this.pos = 0
    this.speed = 0
    this.state = 'idle' // idle | spinning | stopping
    this.sprites = Array.from({ length: ROWS + 1 }, () =>
      scene.add.image(reelX(index) + CELL / 2, 0, `sym-${symbols[0]}`).setScale(SYMBOL_SCALE).setDepth(2),
    )
  }

  symbolAt(i) {
    if (!this.tape.has(i)) this.tape.set(i, this.symbols[Math.floor(Math.random() * this.symbols.length)])
    return this.tape.get(i)
  }

  setColumn(column) {
    this.tape.clear()
    this.pos = 0
    column.forEach((s, r) => this.tape.set(r, s))
    this.sprites.forEach((s) => s.setScale(SYMBOL_SCALE).setAlpha(1))
    this.render()
  }

  render() {
    const top = Math.floor(-this.pos)
    this.sprites.forEach((sprite, s) => {
      const i = top + s
      sprite.setTexture(`sym-${this.symbolAt(i)}`)
      sprite.y = TOP + (i + this.pos) * CELL + CELL / 2
    })
    // Forget tape far below the window so the map stays small.
    if (this.tape.size > 64) for (const k of this.tape.keys()) if (k > top + ROWS + 4) this.tape.delete(k)
  }

  start() {
    this.state = 'spinning'
    this.speed = 0
    this.sprites.forEach((s) => s.setScale(SYMBOL_SCALE, SYMBOL_SCALE * 1.12).setAlpha(0.92))
    // small lift before the drop
    const proxy = { pos: this.pos }
    this.scene.tweens.add({
      targets: proxy,
      pos: this.pos - 0.18,
      duration: 110,
      ease: 'Quad.easeOut',
      delay: this.index * 45,
      onUpdate: () => {
        if (this.state !== 'spinning') return // a stop took over
        this.pos = proxy.pos
        this.render()
      },
      onComplete: () => {
        if (this.state === 'spinning') this.speed = 0.001
      },
    })
  }

  update(deltaMs) {
    if (this.state !== 'spinning' || this.speed === 0) return
    this.speed = Math.min(SPIN_SPEED, this.speed + deltaMs * 0.06)
    this.pos += (this.speed * deltaMs) / 1000
    this.render()
  }

  stopOn(column, duration) {
    return new Promise((resolve) => {
      this.state = 'stopping'
      const target = Math.ceil(this.pos) + 4
      column.forEach((s, r) => this.tape.set(-target + r, s))
      const proxy = { pos: this.pos }
      this.stopTween = this.scene.tweens.add({
        targets: proxy,
        pos: target,
        duration,
        ease: 'Back.easeOut',
        easeParams: [1.05],
        onUpdate: () => {
          this.pos = proxy.pos
          this.render()
        },
        onComplete: () => {
          this.stopTween = null
          this.state = 'idle'
          this.setColumn(column)
          sfx.reelStop(this.index)
          resolve()
        },
      })
    })
  }

  spriteAtRow(row) {
    // After setColumn, sprite s shows tape index s, i.e. row s.
    return this.sprites[row]
  }
}

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------
export class SlotScene extends Phaser.Scene {
  constructor({ symbols, paylines, scatterSymbol, initialGrid, onReady }) {
    super('slot')
    this.cfg = { symbols, paylines, scatterSymbol, initialGrid }
    this.onReady = onReady
    this.reels = []
    this.winTweens = []
    this.cellObjects = []
    this.cellTweens = []
    this.dimmed = false
    this.lineCycle = null
    this.spinStartedAt = 0
    this.turbo = false
    this.quick = false
    this.pendingStops = []
  }

  timing() {
    if (this.quick) return TIMING.quick
    return this.turbo ? TIMING.turbo : TIMING.normal
  }

  // Land every reel now: fire queued stops and finish stops already moving.
  quickStop() {
    this.quick = true
    const queued = this.pendingStops
    this.pendingStops = []
    queued.forEach((t) => t.remove(true))
    this.reels.forEach((r) => r.stopTween?.complete())
  }

  create() {
    this.tweens.setLagSmooth() // tweens follow real time too (see createSlotGame fps config)
    this.makeTextures()
    this.drawCabinet()
    this.reels = Array.from({ length: REELS }, (_, i) => new Reel(this, i, this.cfg.symbols))
    this.reels.forEach((reel, i) => reel.setColumn(this.cfg.initialGrid.map((row) => row[i])))
    this.drawLineMarkers()
    this.lineGfx = this.add.graphics().setDepth(6)
    this.infoBg = this.add.graphics().setDepth(19)
    this.miniGfx = this.add.graphics().setDepth(20)

    // Dark panel behind big-win text so it never reads as a reel symbol.
    this.bigPanel = this.add.graphics().setDepth(19).setVisible(false)
    this.bigPanel.fillStyle(0x0f2a20, 0.88)
    this.bigPanel.fillRoundedRect(WIDTH / 2 - 520, TOP + (ROWS * CELL) / 2 - 190, 1040, 380, 44)
    this.bigPanel.lineStyle(8, 0xd9b873, 1)
    this.bigPanel.strokeRoundedRect(WIDTH / 2 - 520, TOP + (ROWS * CELL) / 2 - 190, 1040, 380, 44)

    this.bigText = this.add
      .text(WIDTH / 2, TOP + (ROWS * CELL) / 2, '', {
        fontFamily: DISPLAY_FONT_FAMILY,
        fontStyle: '900',
        fontSize: '130px',
        color: '#f7edd6',
        stroke: '#143526',
        strokeThickness: 16,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setShadow(0, 8, 'rgba(255,79,180,0.6)', 24, true, true)
      .setVisible(false)

    this.infoText = this.add
      .text(WIDTH / 2, HEIGHT - BOTTOM / 2, '', {
        fontFamily: '"Manrope Variable", system-ui, sans-serif',
        fontStyle: '800',
        fontSize: '40px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(20)

    this.coinRain = this.add
      .particles(0, 0, 'coin', {
        x: { min: SIDE, max: WIDTH - SIDE },
        y: -40,
        speedY: { min: 150, max: 480 },
        speedX: { min: -140, max: 140 },
        gravityY: 1100,
        rotate: { min: 0, max: 360 },
        scale: { min: 0.45, max: 0.85 },
        lifespan: 2200,
        quantity: 2,
        frequency: 35,
        emitting: false,
      })
      .setDepth(18)

    this.sparks = this.add
      .particles(0, 0, 'spark', {
        speed: { min: 120, max: 420 },
        scale: { start: 1.1, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 700,
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(19)

    this.onReady?.(this.api())
  }

  update(_time, delta) {
    for (const reel of this.reels) reel.update(delta)
  }

  // ----- textures ------------------------------------------------------------
  makeTextures() {
    const add = (key, canvas) => {
      if (this.textures.exists(key)) this.textures.remove(key)
      this.textures.addCanvas(key, canvas)
    }
    for (const [name, canvas] of Object.entries(paintSymbols(SYMBOL_TEX))) add(`sym-${name}`, canvas)
    add('coin', paintCoin(64))
    add('spark', paintSpark(48))

    // Reel background (warm ivory cylinder)
    const bg = document.createElement('canvas')
    bg.width = CELL
    bg.height = ROWS * CELL
    let ctx = bg.getContext('2d')
    let g = ctx.createLinearGradient(0, 0, CELL, 0)
    g.addColorStop(0, '#d8cfb4')
    g.addColorStop(0.5, '#fbf7ec')
    g.addColorStop(1, '#d8cfb4')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, CELL, ROWS * CELL)
    ctx.fillStyle = 'rgba(42, 26, 16, 0.1)'
    for (let r = 1; r < ROWS; r++) ctx.fillRect(10, r * CELL - 1, CELL - 20, 2)
    add('reel-bg', bg)

    // Cylinder shading on top of the symbols
    const sh = document.createElement('canvas')
    sh.width = CELL
    sh.height = ROWS * CELL
    ctx = sh.getContext('2d')
    g = ctx.createLinearGradient(0, 0, 0, ROWS * CELL)
    g.addColorStop(0, 'rgba(26, 16, 9, 0.5)')
    g.addColorStop(0.14, 'rgba(26, 16, 9, 0)')
    g.addColorStop(0.86, 'rgba(26, 16, 9, 0)')
    g.addColorStop(1, 'rgba(26, 16, 9, 0.5)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, CELL, ROWS * CELL)
    add('reel-shade', sh)

    // Cabinet frame with the reel windows cut out (this is what clips the reels)
    const fr = document.createElement('canvas')
    fr.width = WIDTH
    fr.height = HEIGHT
    ctx = fr.getContext('2d')
    g = ctx.createLinearGradient(0, 0, 0, HEIGHT)
    g.addColorStop(0, '#6b4126')
    g.addColorStop(0.5, '#3a2416')
    g.addColorStop(1, '#5c3620')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(0, 0, WIDTH, HEIGHT, 44)
    ctx.fill()
    ctx.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < REELS; i++) {
      ctx.beginPath()
      ctx.roundRect(reelX(i), TOP, CELL, ROWS * CELL, 20)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
    const gold = ctx.createLinearGradient(0, 0, 0, HEIGHT)
    gold.addColorStop(0, '#f7edd6')
    gold.addColorStop(0.45, '#c08e3c')
    gold.addColorStop(1, '#8a5e14')
    ctx.strokeStyle = gold
    ctx.lineWidth = 6
    for (let i = 0; i < REELS; i++) {
      ctx.beginPath()
      ctx.roundRect(reelX(i) - 3, TOP - 3, CELL + 6, ROWS * CELL + 6, 22)
      ctx.stroke()
    }
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.roundRect(4, 4, WIDTH - 8, HEIGHT - 8, 40)
    ctx.stroke()
    // gloss on the top band
    const gloss = ctx.createLinearGradient(0, 0, 0, TOP)
    gloss.addColorStop(0, 'rgba(247,237,214,0.18)')
    gloss.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gloss
    ctx.beginPath()
    ctx.roundRect(10, 10, WIDTH - 20, TOP - 14, 30)
    ctx.fill()
    add('frame', fr)
  }

  drawCabinet() {
    for (let i = 0; i < REELS; i++) {
      this.add.image(reelX(i), TOP, 'reel-bg').setOrigin(0).setDepth(0)
      this.add.image(reelX(i), TOP, 'reel-shade').setOrigin(0).setDepth(4)
    }
    this.add.image(0, 0, 'frame').setOrigin(0).setDepth(5)

    // Marquee lights that chase; faster during wins.
    const n = 26
    this.lights = Array.from({ length: n }, (_, i) => {
      const x = SIDE + 20 + (i * (WIDTH - 2 * SIDE - 40)) / (n - 1)
      return this.add.circle(x, TOP / 2, 9, i % 2 ? 0xc04a5b : 0xd9b873).setDepth(6)
    })
    this.lightStep = 0
    this.lightTimer = this.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => {
        this.lightStep++
        this.lights.forEach((l, i) => l.setAlpha((i + this.lightStep) % 3 === 0 ? 1 : 0.35))
      },
    })
  }

  drawLineMarkers() {
    this.markers = []
    const place = (side, rowOf) => {
      const groups = new Map()
      this.cfg.paylines.forEach((line, idx) => {
        const row = rowOf(line)
        if (!groups.has(row)) groups.set(row, [])
        groups.get(row).push(idx)
      })
      for (const [row, idxs] of groups) {
        idxs.forEach((idx, k) => {
          const y = TOP + row * CELL + CELL / 2 + (k - (idxs.length - 1) / 2) * 58
          const x = side === 'left' ? SIDE / 2 : WIDTH - SIDE / 2
          const circle = this.add.circle(x, y, 25, LINE_COLORS[idx % LINE_COLORS.length]).setDepth(7).setStrokeStyle(4, 0xffffff, 0.9)
          const label = this.add
            .text(x, y, String(idx + 1), { fontFamily: '"Manrope Variable", sans-serif', fontStyle: '800', fontSize: '26px', color: '#0f2a20' })
            .setOrigin(0.5)
            .setDepth(8)
          this.markers.push({ line: idx, circle, label })
        })
      }
    }
    place('left', (line) => line[0])
    place('right', (line) => line[line.length - 1])
  }

  // ----- win presentation ----------------------------------------------------
  // Rules the player must be able to read at a glance:
  //  * only the symbols that pay stay bright, everything else is dimmed;
  //  * the payline is drawn solid through the paying symbols and faint beyond;
  //  * each line is then shown on its own with its shape, symbol and payout.

  // Line from its left marker through the winning cells (solid), then faint to the right marker.
  drawLine(lineIndex, count = REELS) {
    const color = LINE_COLORS[lineIndex % LINE_COLORS.length]
    const pts = this.cfg.paylines[lineIndex].map((row, reel) => cellCenter(row, reel))
    const head = [{ x: SIDE / 2 + 26, y: pts[0].y }, ...pts.slice(0, count)]
    const tail = [pts[count - 1], ...pts.slice(count), { x: WIDTH - SIDE / 2 - 26, y: pts[pts.length - 1].y }]
    const stroke = (path, alpha) => {
      for (const [width, a] of [[30, 0.25], [14, 0.7], [6, 1]]) {
        this.lineGfx.lineStyle(width, width === 6 ? 0xffffff : color, a * alpha)
        this.lineGfx.beginPath()
        path.forEach((p, i) => (i ? this.lineGfx.lineTo(p.x, p.y) : this.lineGfx.moveTo(p.x, p.y)))
        this.lineGfx.strokePath()
      }
    }
    if (count < REELS) stroke(tail, 0.18)
    stroke(head, 1)
    // A dot on every paying symbol makes the "this one counts" link explicit.
    pts.slice(0, count).forEach((p) => {
      this.lineGfx.fillStyle(color, 1).fillCircle(p.x, p.y, 13)
      this.lineGfx.lineStyle(4, 0xffffff, 1).strokeCircle(p.x, p.y, 13)
    })
  }

  // Dim every symbol except the given cells; with no cells, everything is lit.
  focusCells(cells) {
    const keep = new Set(cells.map(([r, c]) => `${r}:${c}`))
    this.reels.forEach((reel, c) =>
      reel.sprites.forEach((sprite, r) => {
        const lit = !cells.length || keep.has(`${r}:${c}`)
        sprite.setAlpha(lit ? 1 : 0.28)
      }),
    )
    this.dimmed = cells.length > 0
  }

  // Frame + glow on one winning cell. Frames sit above the reel shading.
  frameCell(row, reel, color, { sparks = true } = {}) {
    const { x, y } = cellCenter(row, reel)
    const glow = this.add.graphics().setDepth(1)
    glow.fillStyle(color, 0.3)
    glow.fillRoundedRect(x - CELL / 2 + 6, y - CELL / 2 + 6, CELL - 12, CELL - 12, 22)
    const frame = this.add.graphics().setDepth(4.5)
    frame.lineStyle(8, color, 1)
    frame.strokeRoundedRect(x - CELL / 2 + 6, y - CELL / 2 + 6, CELL - 12, CELL - 12, 22)
    frame.lineStyle(3, 0xffffff, 0.9)
    frame.strokeRoundedRect(x - CELL / 2 + 12, y - CELL / 2 + 12, CELL - 24, CELL - 24, 18)
    this.cellObjects.push(glow, frame)
    const sprite = this.reels[reel].spriteAtRow(row)
    this.cellTweens.push(
      this.tweens.add({ targets: sprite, scale: SYMBOL_SCALE * 1.1, duration: 360, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
    )
    if (sparks) this.sparks.explode(8, x, y)
  }

  clearCells() {
    this.cellTweens.forEach((t) => t.stop())
    this.cellTweens = []
    this.cellObjects.forEach((o) => o.destroy())
    this.cellObjects = []
    this.reels.forEach((r) => r.sprites.forEach((s) => s.setScale(SYMBOL_SCALE)))
  }

  pulseMarker(line) {
    for (const m of this.markers) {
      if (m.line !== line) continue
      this.winTweens.push(this.tweens.add({ targets: m.circle, scale: 1.3, duration: 260, yoyo: true, repeat: -1 }))
    }
  }

  // Small picture of a payline's shape next to the info text.
  drawMiniLine(lineIndex, x, y) {
    const g = this.miniGfx
    const w = 22
    const h = 14
    const color = LINE_COLORS[lineIndex % LINE_COLORS.length]
    const line = lineIndex == null ? null : this.cfg.paylines[lineIndex]
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < REELS; c++) {
        const on = line && line[c] === r
        g.fillStyle(on ? color : 0xffffff, on ? 1 : 0.22)
        g.fillRoundedRect(x + c * (w + 3), y + r * (h + 3), w, h, 3)
      }
    }
    return REELS * (w + 3)
  }

  setInfo(text, color, lineIndex) {
    this.miniGfx.clear()
    this.infoBg.clear()
    this.infoText.setColor(color).setText(text)
    if (!text) return
    const hasMini = lineIndex != null
    const mini = hasMini ? REELS * 25 + 22 : 0
    const total = mini + this.infoText.width
    const left = WIDTH / 2 - total / 2
    const cy = HEIGHT - BOTTOM / 2
    this.infoBg.fillStyle(0x0a1d16, 0.9)
    this.infoBg.fillRoundedRect(left - 26, cy - 30, total + 52, 60, 30)
    this.infoBg.lineStyle(3, Phaser.Display.Color.HexStringToColor(color).color, 0.9)
    this.infoBg.strokeRoundedRect(left - 26, cy - 30, total + 52, 60, 30)
    if (hasMini) this.drawMiniLine(lineIndex, left, cy - (ROWS * 17 - 3) / 2)
    this.infoText.setX(left + mini + this.infoText.width / 2)
  }

  clearWins() {
    this.winTweens.forEach((t) => t.stop())
    this.winTweens = []
    this.clearCells()
    this.focusCells([])
    this.lineCycle?.remove()
    this.lineCycle = null
    this.lineGfx.clear()
    this.markers.forEach((m) => m.circle.setScale(1))
    this.tweens.killTweensOf(this.bigText)
    this.tweens.killTweensOf(this.bigPanel)
    this.bigText.setVisible(false)
    this.bigPanel.setVisible(false)
    this.setInfo('', '#ffffff')
    this.coinRain.stop()
    this.lightTimer.delay = 140
  }

  winLevel(win, stake) {
    const r = win / stake
    if (r >= 40) return { level: 4, label: 'MEGA WIN' }
    if (r >= 15) return { level: 3, label: 'HUGE WIN' }
    if (r >= 5) return { level: 2, label: 'BIG WIN' }
    return { level: 1, label: 'WIN' }
  }

  // Every item that paid: lines first, then the scatter.
  winItems(round) {
    const items = round.lineWins.map((w) => ({ kind: 'line', w, cells: w.positions, color: LINE_COLORS[w.line % LINE_COLORS.length] }))
    if (round.scatter?.positions?.length) items.push({ kind: 'scatter', w: round.scatter, cells: round.scatter.positions, color: 0x4ca09e })
    return items
  }

  present(round, stake) {
    return new Promise((resolve) => {
      if (!round.win) return resolve()
      const items = this.winItems(round)
      const T = this.timing()

      // Phase 1: everything that paid, together.
      this.focusCells(items.flatMap((it) => it.cells))
      items.forEach((it) => {
        if (it.kind === 'line') {
          this.drawLine(it.w.line, it.w.count)
          this.pulseMarker(it.w.line)
        }
        it.cells.forEach(([row, reel]) => this.frameCell(row, reel, it.color))
      })

      const { level, label } = this.winLevel(round.win, stake)
      this.lightTimer.delay = 60
      if (level >= 2) {
        sfx.bigWin()
        this.coinRain.start()
        this.time.delayedCall(1200 + level * 500, () => this.coinRain.stop())
      } else {
        sfx.win(Math.min(3, Math.ceil(round.win / stake)))
      }

      const finish = () => {
        this.startLineCycle(round)
        resolve()
      }

      // Small wins: count up in the info bar, never on top of the symbols.
      if (level < 2) {
        this.tweens.addCounter({
          from: 0,
          to: round.win,
          duration: T.countSmall,
          ease: 'Quad.easeOut',
          onUpdate: (tw) => this.setInfo(`WIN  ${Math.round(tw.getValue()).toLocaleString('en-US')}`, '#d9b873'),
          onComplete: () => {
            this.setInfo(`WIN  ${round.win.toLocaleString('en-US')}`, '#d9b873')
            this.time.delayedCall(T.holdSmall, finish)
          },
        })
        return
      }

      // Big wins: centre panel with a count-up.
      const duration = T.countBigBase + level * (this.turbo || this.quick ? 200 : 450)
      this.bigPanel.setVisible(true).setAlpha(0)
      this.tweens.add({ targets: this.bigPanel, alpha: 1, duration: 200 })
      this.bigText.setVisible(true).setAlpha(1).setScale(0.4)
      this.tweens.add({ targets: this.bigText, scale: 1, duration: 360, ease: 'Back.easeOut' })
      let lastTick = 0
      this.tweens.addCounter({
        from: 0,
        to: round.win,
        duration,
        ease: 'Quad.easeOut',
        onUpdate: (tw) => {
          this.bigText.setText(`${label}\n${Math.round(tw.getValue()).toLocaleString('en-US')}`)
          if (tw.elapsed - lastTick > 70) {
            lastTick = tw.elapsed
            sfx.countTick()
          }
        },
        onComplete: () => {
          this.bigText.setText(`${label}\n${round.win.toLocaleString('en-US')}`)
          this.setInfo(`TOTAL WIN  ${round.win.toLocaleString('en-US')}`, '#d9b873')
          this.tweens.add({
            targets: [this.bigText, this.bigPanel],
            alpha: 0,
            delay: T.holdBig,
            duration: 350,
            onComplete: () => {
              this.bigText.setVisible(false)
              this.bigPanel.setVisible(false)
            },
          })
          this.time.delayedCall(T.holdBig + 350, finish)
        },
      })
    })
  }

  // After the total, each paying line on its own, on repeat, until the next spin.
  startLineCycle(round) {
    const items = this.winItems(round).filter((it) => it.kind === 'line' || it.w.payout > 0)
    if (!items.length) return
    let i = 0
    const show = () => {
      const item = items[i % items.length]
      this.lineGfx.clear()
      this.clearCells()
      this.focusCells(item.cells)
      item.cells.forEach(([row, reel]) => this.frameCell(row, reel, item.color, { sparks: false }))
      if (item.kind === 'line') {
        const { line, count, symbol, payout } = item.w
        this.drawLine(line, count)
        this.setInfo(`LINE ${line + 1}  ·  ${count} × ${symbol.toUpperCase()}  ·  ${payout.toLocaleString('en-US')}`, css(item.color), line)
      } else {
        this.setInfo(`${item.w.count} × DIAMOND SCATTER  ·  ${item.w.payout.toLocaleString('en-US')}`, '#4ca09e')
      }
      i++
    }
    show()
    if (items.length > 1) this.lineCycle = this.time.addEvent({ delay: 1700, loop: true, callback: show })
  }

  banner(title, subtitle) {
    return new Promise((resolve) => {
      const cx = WIDTH / 2
      const cy = TOP + (ROWS * CELL) / 2
      const panel = this.add.graphics().setDepth(30)
      panel.fillStyle(0x143526, 0.92)
      panel.fillRoundedRect(cx - 560, cy - 170, 1120, 340, 40)
      panel.lineStyle(8, 0xd9b873, 1)
      panel.strokeRoundedRect(cx - 560, cy - 170, 1120, 340, 40)
      const t1 = this.add
        .text(cx, cy - 40, title, {
          fontFamily: DISPLAY_FONT_FAMILY,
          fontStyle: '900',
          fontSize: '96px',
          color: '#d9b873',
          stroke: '#0f2a20',
          strokeThickness: 12,
        })
        .setOrigin(0.5)
        .setDepth(31)
      const t2 = this.add
        .text(cx, cy + 80, subtitle, { fontFamily: '"Manrope Variable", sans-serif', fontStyle: '800', fontSize: '44px', color: '#ffffff' })
        .setOrigin(0.5)
        .setDepth(31)
      const group = [panel, t1, t2]
      group.forEach((o) => o.setAlpha(0))
      this.sparks.explode(40, cx, cy)
      this.tweens.add({ targets: group, alpha: 1, duration: 260 })
      this.tweens.add({ targets: [t1], scale: { from: 0.6, to: 1 }, duration: 420, ease: 'Back.easeOut' })
      this.time.delayedCall(1900, () => {
        this.tweens.add({
          targets: group,
          alpha: 0,
          duration: 300,
          onComplete: () => {
            group.forEach((o) => o.destroy())
            resolve()
          },
        })
      })
    })
  }

  // ----- public API (used by React) -----------------------------------------
  api() {
    return {
      setTurbo: (on) => {
        this.turbo = on
      },
      quickStop: () => this.quickStop(),
      startSpin: () => {
        this.clearWins()
        this.quick = false
        this.pendingStops = []
        this.spinStartedAt = this.time.now
        sfx.spinStart()
        this.reels.forEach((r) => r.start())
      },
      stop: (grid) =>
        new Promise((resolve) => {
          const T = this.timing()
          const wait = Math.max(0, T.minSpin - (this.time.now - this.spinStartedAt))
          let delay = wait
          let scattersSoFar = 0
          const done = []
          this.reels.forEach((reel, i) => {
            const column = grid.map((row) => row[i])
            // Build suspense when the bonus is one diamond away.
            if (scattersSoFar >= 2) delay += T.anticipation
            done.push(
              new Promise((res) => {
                const land = () => reel.stopOn(column, this.timing().stopMs).then(res)
                if (delay <= 0) land()
                else this.pendingStops.push(this.time.delayedCall(delay, land))
              }),
            )
            delay += T.stagger
            scattersSoFar += column.filter((s) => s === this.cfg.scatterSymbol).length
          })
          Promise.all(done).then(resolve)
        }),
      present: (round, stake) => this.present(round, stake),
      banner: (title, subtitle) => this.banner(title, subtitle),
      clearWins: () => this.clearWins(),
    }
  }
}
