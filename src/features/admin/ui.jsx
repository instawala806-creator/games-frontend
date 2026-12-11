import { cn } from '../../design/ui/cn'

// The panel's own small set of parts. Deliberately plainer than the floor:
// an operator is reading numbers and acting on them, not being entertained.

export function Card({ title, action, className, children }) {
  return (
    <section className={cn('rounded-xl border border-white/10 bg-ink-950/45', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-white/8 px-4 py-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-gold-200">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-white/10 bg-ink-950/45 p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-haze">{label}</p>
      <p
        className={cn(
          'mt-1.5 font-display text-2xl font-bold tabular-nums',
          tone === 'good' ? 'text-jade' : tone === 'bad' ? 'text-ruby' : 'text-gold-100',
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[11px] text-haze">{sub}</p>}
    </div>
  )
}

// `wide` is for the full-page tables, which carry enough columns to be
// worth a sideways scroll on a phone. In the narrow drawer it is off, so
// the columns simply share the width they have.
export function Table({ head, children, empty, colSpan = 4, wide = true }) {
  return (
    <div className={cn(wide && 'overflow-x-auto')}>
      <table className={cn('w-full text-sm', wide ? 'min-w-[34rem]' : '[&_td]:px-0 [&_th]:px-0')}>
        <thead>
          <tr className="border-b border-white/8 text-left">
            {head.map((h) => (
              <th
                key={h.key ?? h.label}
                scope="col"
                className={cn('px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-haze', h.right && 'text-right')}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {children ?? null}
          {empty && (
            <tr>
              <td colSpan={colSpan} className="px-4 py-8 text-center text-haze">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export const Td = ({ right, mono, className, children, ...rest }) => (
  <td className={cn('px-4 py-2.5 text-mist', right && 'text-right', mono && 'tabular-nums', className)} {...rest}>
    {children}
  </td>
)

const PILL = {
  active: 'border-jade/40 bg-jade/12 text-jade',
  suspended: 'border-ruby/45 bg-ruby/12 text-ruby',
  admin: 'border-gold-300/50 bg-gold-400/12 text-gold-100',
  user: 'border-white/15 text-haze',
  available: 'border-jade/40 bg-jade/12 text-jade',
  maintenance: 'border-gold-300/45 bg-gold-400/12 text-gold-200',
  'coming-soon': 'border-white/15 text-haze',
}

export const Pill = ({ children, kind }) => (
  <span className={cn('inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold', PILL[kind] ?? PILL.user)}>{children}</span>
)

export function Pager({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  if (total === 0) return null
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/8 px-4 py-2.5 text-xs text-haze">
      <span className="tabular-nums">
        {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
      </span>
      <span className="flex gap-1.5">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="rounded-lg border border-white/12 px-2.5 py-1 font-semibold transition-colors hover:text-mist disabled:opacity-35"
        >
          Back
        </button>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          className="rounded-lg border border-white/12 px-2.5 py-1 font-semibold transition-colors hover:text-mist disabled:opacity-35"
        >
          Next
        </button>
      </span>
    </div>
  )
}

export const Money = ({ n, signed }) => (
  <span className={cn('tabular-nums', signed && (n > 0 ? 'text-jade' : n < 0 ? 'text-ruby' : 'text-haze'))}>
    {signed && n > 0 ? '+' : ''}
    {new Intl.NumberFormat('en-US').format(Math.round(n ?? 0))}
  </span>
)
