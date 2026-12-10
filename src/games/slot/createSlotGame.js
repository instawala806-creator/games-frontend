import Phaser from 'phaser'
import { HEIGHT, SlotScene, WIDTH } from './SlotScene'

/**
 * Boots Phaser inside `parent` and resolves with the scene's API once ready.
 * Returns { ready: Promise<api>, destroy }. Always call destroy on unmount.
 */
export function createSlotGame(parent, { symbols, paylines, scatterSymbol, initialGrid }) {
  let resolveReady
  const ready = new Promise((r) => (resolveReady = r))
  const scene = new SlotScene({ symbols, paylines, scatterSymbol, initialGrid, onReady: (api) => resolveReady(api) })
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WIDTH,
    height: HEIGHT,
    transparent: true,
    banner: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true },
    // Use real elapsed time even when frames drop (slow device, background
    // tab), so reels always stop on schedule instead of lagging behind.
    fps: { smoothStep: false, panicMax: 0 },
    scene: [scene],
  })
  return {
    ready,
    destroy: () => game.destroy(true),
  }
}

export const GAME_ASPECT = `${WIDTH} / ${HEIGHT}`
