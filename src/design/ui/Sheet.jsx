import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { cn } from './cn'

/**
 * Accessible modal built on <dialog>. Slides up as a bottom sheet on phones
 * and shows as a centred panel on larger screens.
 */
export default function Sheet({ open, onClose, title, children, className, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={cn(
        'sheet m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-white/15 bg-ink-900/95 p-0 text-white shadow-glow-deep',
        'backdrop:bg-ink-950/70 backdrop:backdrop-blur-sm',
        'sm:m-auto sm:rounded-3xl',
        wide ? 'sm:w-[min(56rem,94vw)]' : 'sm:w-[min(28rem,94vw)]',
        className,
      )}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-ink-900/95 px-5 py-4 pb-[max(1rem,0px)]">
        <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/25 sm:hidden" />
        <h2 className="font-display text-xl font-semibold text-gold-100">{title}</h2>
        <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Close">
          <X size={20} />
        </button>
      </div>
      <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  )
}
