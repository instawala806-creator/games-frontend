// Fixed, decorative backdrop: a dim bottle-green card room lit by one warm
// brass lamp above. Quiet and even, so the tables and cards carry the colour.
export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ background: 'linear-gradient(185deg, #123526 0%, #0a1d16 55%, #071712 100%)' }}
    >
      {/* Lamplight spilling down the back wall */}
      <div
        className="absolute inset-x-0 top-0 h-[70vh]"
        style={{ background: 'radial-gradient(ellipse 70% 100% at 50% -10%, rgb(192 142 60 / 0.3), rgb(21 55 42 / 0.35) 45%, transparent 72%)' }}
      />
      {/* The room falls away at the edges */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 85% 70% at 50% 35%, transparent 40%, rgb(4 14 10 / 0.75) 100%)' }}
      />
      {/* Faint woven felt, so the dark isn't flat */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgb(255 255 255 / 0.5) 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.4) 0 1px, transparent 1px 4px)',
          backgroundSize: '6px 6px',
        }}
      />
      {/* Warm pool of light on the floor, under the tables */}
      <div
        className="absolute inset-x-0 bottom-0 h-[45vh]"
        style={{ background: 'radial-gradient(ellipse 60% 100% at 50% 130%, rgb(122 75 42 / 0.4), transparent 70%)' }}
      />
    </div>
  )
}
