import { LogoMark } from '../../design/ui/Logo'

export default function PageLoader() {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <LogoMark className="h-14 w-14 animate-pulse" />
        <span className="text-xs uppercase tracking-[0.3em] text-haze">Loading</span>
      </div>
    </div>
  )
}
