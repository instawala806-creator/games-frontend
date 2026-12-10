import { cn } from './cn'

export default function GlassCard({ as: Tag = 'div', className, children, ...rest }) {
  return (
    <Tag className={cn('glass gold-frame rounded-3xl shadow-card', className)} {...rest}>
      {children}
    </Tag>
  )
}
