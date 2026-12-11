// Original sound effects synthesised with the Web Audio API (no audio files).
const STORAGE_KEY = 'ng-sound-muted'

class SoundFx {
  constructor() {
    this.ctx = null
    this.master = null
    this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1'
  }

  // Browsers only allow audio after a user gesture; call this from a click.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.55
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume()
  }

  setMuted(muted) {
    this.muted = muted
    localStorage.setItem(STORAGE_KEY, muted ? '1' : '0')
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.02)
  }

  get ready() {
    return this.ctx && !this.muted
  }

  tone(freq, dur, { type = 'sine', gain = 0.25, delay = 0, slideTo, attack = 0.005 } = {}) {
    if (!this.ready) return
    const t = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g).connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  noise(dur, { gain = 0.2, delay = 0, from = 400, to = 3000, q = 1.2 } = {}) {
    if (!this.ready) return
    const t = this.ctx.currentTime + delay
    const len = Math.ceil(this.ctx.sampleRate * dur)
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + dur)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter).connect(g).connect(this.master)
    src.start(t)
  }

  click() {
    this.tone(1400, 0.05, { type: 'triangle', gain: 0.12 })
  }
  spinStart() {
    this.noise(0.45, { gain: 0.18, from: 300, to: 2400 })
    this.tone(220, 0.35, { type: 'sawtooth', gain: 0.05, slideTo: 660 })
  }
  reelStop(i) {
    this.tone(140 - i * 6, 0.12, { type: 'sine', gain: 0.35, slideTo: 70 })
    this.tone(1800 + i * 120, 0.04, { type: 'square', gain: 0.04 })
  }
  win(level = 1) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    const count = Math.min(2 + level, notes.length)
    for (let i = 0; i < count; i++) this.tone(notes[i], 0.22, { type: 'triangle', gain: 0.18, delay: i * 0.09 })
  }
  bigWin() {
    const seq = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5, 1567.98]
    seq.forEach((f, i) => {
      this.tone(f, 0.28, { type: 'triangle', gain: 0.2, delay: i * 0.11 })
      this.tone(f / 2, 0.28, { type: 'sine', gain: 0.1, delay: i * 0.11 })
    })
    this.noise(1.2, { gain: 0.06, from: 4000, to: 9000, delay: 0.2, q: 0.6 })
  }
  freeSpins() {
    for (let i = 0; i < 10; i++) this.tone(880 * Math.pow(2, i / 7), 0.18, { type: 'sine', gain: 0.14, delay: i * 0.06 })
  }
  // Table games
  chip() {
    this.tone(2600, 0.035, { type: 'triangle', gain: 0.1 })
    this.tone(1700, 0.05, { type: 'sine', gain: 0.08, delay: 0.015 })
  }
  ballLaunch() {
    this.noise(0.6, { gain: 0.12, from: 1800, to: 600, q: 0.8 })
  }
  ballRoll(dur) {
    this.noise(dur, { gain: 0.05, from: 900, to: 500, q: 0.7 })
  }
  ballTick(strength = 1) {
    this.tone(1900 + Math.random() * 600, 0.025, { type: 'square', gain: 0.03 * strength })
  }
  ballDrop() {
    this.tone(320, 0.09, { type: 'sine', gain: 0.25, slideTo: 160 })
    this.tone(2400, 0.03, { type: 'triangle', gain: 0.06 })
  }
  lose() {
    this.tone(330, 0.18, { type: 'sine', gain: 0.08, slideTo: 247 })
  }
  // Cards
  card() {
    this.noise(0.09, { gain: 0.16, from: 5200, to: 1800, q: 0.9 })
    this.tone(180, 0.04, { type: 'sine', gain: 0.05, delay: 0.05 })
  }
  flip() {
    this.noise(0.06, { gain: 0.12, from: 2600, to: 4800, q: 1.4 })
  }
  blackjack() {
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', gain: 0.12, delay: i * 0.07 }))
  }
  countTick() {
    this.tone(2200, 0.03, { type: 'square', gain: 0.025 })
  }

  // ── Crash: a single-engine plane ────────────────────────────────────────
  // The engine is one long-running voice whose pitch and brightness follow
  // the multiplier, so the room hears the climb instead of watching it.
  engineStart() {
    if (!this.ready || this.engine) return
    const t = this.ctx.currentTime
    const out = this.ctx.createGain()
    out.gain.setValueAtTime(0.0001, t)
    out.gain.exponentialRampToValueAtTime(0.07, t + 0.4)

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 3.5
    filter.frequency.setValueAtTime(480, t)

    const body = this.ctx.createOscillator()
    body.type = 'sawtooth'
    body.frequency.setValueAtTime(56, t)
    const upper = this.ctx.createOscillator()
    upper.type = 'square'
    upper.frequency.setValueAtTime(84, t)
    const upperGain = this.ctx.createGain()
    upperGain.gain.value = 0.3

    // a slow wobble, the way a propeller beats against itself
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 11
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 6
    lfo.connect(lfoGain).connect(body.frequency)

    body.connect(filter)
    upper.connect(upperGain).connect(filter)
    filter.connect(out).connect(this.master)
    body.start(t)
    upper.start(t)
    lfo.start(t)
    this.engine = { body, upper, lfo, out, filter }
    this.noise(0.5, { gain: 0.1, from: 300, to: 1500, q: 0.7 })
  }

  /** Follow the climb: `mult` is in hundredths, as everywhere else. */
  engineTo(mult) {
    if (!this.engine) return
    const t = this.ctx.currentTime
    const climb = Math.min(2.4, Math.log(Math.max(1, mult / 100)))
    this.engine.body.frequency.setTargetAtTime(56 + climb * 42, t, 0.12)
    this.engine.upper.frequency.setTargetAtTime(84 + climb * 70, t, 0.12)
    this.engine.filter.frequency.setTargetAtTime(480 + climb * 900, t, 0.15)
    this.engine.lfo.frequency.setTargetAtTime(11 + climb * 6, t, 0.2)
  }

  engineStop(fade = 0.25) {
    const e = this.engine
    if (!e) return
    this.engine = null
    const t = this.ctx.currentTime
    e.out.gain.cancelScheduledValues(t)
    e.out.gain.setValueAtTime(Math.max(0.0001, e.out.gain.value), t)
    e.out.gain.exponentialRampToValueAtTime(0.0001, t + fade)
    e.body.stop(t + fade + 0.05)
    e.upper.stop(t + fade + 0.05)
    e.lfo.stop(t + fade + 0.05)
  }

  flyAway() {
    this.engineStop(0.5)
    // the engine note falls away as the plane leaves
    this.tone(300, 0.75, { type: 'sawtooth', gain: 0.1, slideTo: 60 })
    this.noise(0.85, { gain: 0.16, from: 2600, to: 240, q: 0.7 })
    this.tone(110, 0.3, { type: 'sine', gain: 0.14, slideTo: 70, delay: 0.1 })
  }

  cashOut(level = 1) {
    const notes = [659.25, 987.77, 1318.5, 1760]
    notes.slice(0, Math.min(2 + level, notes.length)).forEach((f, i) => {
      this.tone(f, 0.26, { type: 'triangle', gain: 0.2, delay: i * 0.07 })
      this.tone(f * 2, 0.12, { type: 'sine', gain: 0.06, delay: i * 0.07 })
    })
    this.noise(0.5, { gain: 0.05, from: 5000, to: 11000, q: 0.5, delay: 0.05 })
  }

  takeOff() {
    this.tone(150, 0.5, { type: 'sawtooth', gain: 0.08, slideTo: 520 })
    this.noise(0.55, { gain: 0.12, from: 500, to: 3200, q: 0.8 })
  }

  betTick(last) {
    this.tone(last ? 1320 : 880, last ? 0.12 : 0.05, { type: 'triangle', gain: last ? 0.12 : 0.06 })
  }
}

export const sfx = new SoundFx()
