// Fixed, decorative backdrop: a bright royal-indigo -> violet -> electric-blue
// gradient with neon colour blooms and a light grid. No black.
export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          'linear-gradient(160deg, #2b1696 0%, #4a1ab0 32%, #7420b4 62%, #2443c4 100%)',
      }}
    >
      <div className="absolute -top-[25%] left-1/2 h-[75vh] w-[110vw] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(176_120_255/0.55),transparent)] blur-2xl" />
      <div className="absolute -right-[10%] top-[8%] h-[55vh] w-[45vw] rounded-full bg-[radial-gradient(closest-side,rgb(62_240_255/0.30),transparent)] blur-2xl" />
      <div className="absolute -right-[5%] top-[45%] h-[55vh] w-[45vw] rounded-full bg-[radial-gradient(closest-side,rgb(244_205_114/0.28),transparent)] blur-2xl" />
      <div className="absolute -left-[15%] bottom-[-15%] h-[70vh] w-[60vw] rounded-full bg-[radial-gradient(closest-side,rgb(255_79_180/0.35),transparent)] blur-2xl" />
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(rgb(255 255 255 / 0.7) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.7) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse at 50% 0%, black 10%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 0%, black 10%, transparent 70%)',
        }}
      />
    </div>
  )
}
