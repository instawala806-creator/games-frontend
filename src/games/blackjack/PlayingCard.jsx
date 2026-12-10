import { memo } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../design/ui/cn'

// One playing card. `card` is a server name like 'AS' or '10H'; null draws
// the back (the dealer's hole card). Cards fly in from the shoe (top right)
// and the hole card turns over in place.

const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' }
const SUIT_NAME = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' }
const RANK_NAME = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' }

const parseCard = (name) => ({ rank: name.slice(0, -1), suit: name.slice(-1) })
const cardLabel = (name) => {
  const { rank, suit } = parseCard(name)
  return `${RANK_NAME[rank] ?? rank} of ${SUIT_NAME[suit]}`
}

function Face({ name, w }) {
  const { rank, suit } = parseCard(name)
  const red = suit === 'H' || suit === 'D'
  const face = rank === 'J' || rank === 'Q' || rank === 'K'
  const color = red ? '#d61f45' : '#1b1240'
  const corner = (
    <span className="flex flex-col items-center leading-none" style={{ color }}>
      <span className="font-extrabold tracking-tighter" style={{ fontSize: w * 0.25 }}>
        {rank}
      </span>
      <span style={{ fontSize: w * 0.2, marginTop: w * 0.01 }}>{SUIT[suit]}</span>
    </span>
  )
  return (
    <div className="absolute inset-0 rounded-[9%] bg-[linear-gradient(160deg,#ffffff,#f3eefc)] shadow-[inset_0_0_0_1px_rgb(43_22_150/0.18)] [backface-visibility:hidden]">
      <div className="absolute" style={{ left: w * 0.07, top: w * 0.06 }}>
        {corner}
      </div>
      <div className="absolute rotate-180" style={{ right: w * 0.07, bottom: w * 0.06 }}>
        {corner}
      </div>
      <div className="absolute inset-0 grid place-items-center">
        {face ? (
          <span
            className="grid place-items-center rounded-[8%] font-display font-black"
            style={{
              width: w * 0.5,
              height: w * 0.78,
              fontSize: w * 0.34,
              color,
              background: red ? 'linear-gradient(160deg,#fff0f3,#ffd9e1)' : 'linear-gradient(160deg,#f1ecff,#ddd2ff)',
              boxShadow: `inset 0 0 0 ${Math.max(1.5, w * 0.025)}px #c08e3c`,
            }}
          >
            {rank}
          </span>
        ) : (
          <span style={{ color, fontSize: rank === 'A' ? w * 0.6 : w * 0.46, lineHeight: 1 }}>{SUIT[suit]}</span>
        )}
      </div>
    </div>
  )
}

function Back({ w }) {
  return (
    <div
      className="absolute inset-0 rounded-[9%] [backface-visibility:hidden]"
      style={{
        background:
          'repeating-linear-gradient(45deg, rgb(217 184 115 / 0.22) 0 2px, transparent 2px 9px), repeating-linear-gradient(-45deg, rgb(217 184 115 / 0.22) 0 2px, transparent 2px 9px), linear-gradient(160deg, #1b5a44, #0f2a20)',
        boxShadow: `inset 0 0 0 ${Math.max(2, w * 0.05)}px #f4f0ff, inset 0 0 0 ${Math.max(3, w * 0.075)}px #c08e3c`,
      }}
    >
      <span className="absolute inset-0 grid place-items-center text-gold-200" style={{ fontSize: w * 0.3 }}>
        ♛
      </span>
    </div>
  )
}

function PlayingCard({ name, w, revealed = true, fly = true, className, style }) {
  const showFace = name && revealed
  return (
    <motion.div
      className={cn('shrink-0 [perspective:800px]', className ?? 'relative')}
      style={{ width: w, height: w * 1.4, ...style }}
      initial={fly ? { x: w * 4, y: -w * 3.2, rotate: 14, opacity: 0 } : false}
      animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      role="img"
      aria-label={showFace ? cardLabel(name) : 'Face-down card'}
    >
      <motion.div
        className="relative h-full w-full rounded-[9%] shadow-[0_6px_16px_rgb(16_6_60/0.45)] [transform-style:preserve-3d]"
        initial={false}
        animate={{ rotateY: showFace ? 0 : 180 }}
        transition={{ duration: 0.45, ease: 'easeInOut' }}
      >
        {name && <Face name={name} w={w} />}
        <div className="absolute inset-0 [transform:rotateY(180deg)] [backface-visibility:hidden]">
          <Back w={w} />
        </div>
      </motion.div>
    </motion.div>
  )
}

export default memo(PlayingCard)
