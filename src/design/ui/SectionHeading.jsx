import { cn } from './cn'

export default function SectionHeading({ eyebrow, title, description, align = 'left', className }) {
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && (
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">{eyebrow}</p>
      )}
      <h2 className="font-display text-3xl font-semibold leading-tight text-gold-100 sm:text-4xl">{title}</h2>
      {description && <p className="mt-4 text-base leading-relaxed text-haze">{description}</p>}
    </div>
  )
}
