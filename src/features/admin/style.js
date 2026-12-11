// Shared bits of the panel that are not components: button classes and the
// one date format the whole panel uses.

export const btn = {
  base: 'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50',
  primary: 'bg-gold-400 text-ink-950 hover:bg-gold-300',
  quiet: 'border border-white/12 text-mist hover:border-gold-300/50 hover:text-gold-100',
  danger: 'border border-ruby/50 bg-ruby/10 text-mist hover:bg-ruby/20',
}

/** Short and unambiguous: an operator scans these, they do not read them. */
export const when = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
