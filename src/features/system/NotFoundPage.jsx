import { ArrowRight } from 'lucide-react'
import Button from '../../design/ui/Button'

export default function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
      <p className="font-display text-7xl font-bold text-gold">404</p>
      <h1 className="mt-4 font-display text-2xl text-gold-100">This table is closed</h1>
      <p className="mt-3 text-haze">The page you were looking for doesn't exist or has moved.</p>
      <Button to="/lobby" className="mt-8">
        Back to the Lobby <ArrowRight size={16} />
      </Button>
    </section>
  )
}
