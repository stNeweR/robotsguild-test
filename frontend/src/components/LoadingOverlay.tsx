import { useEffect, useState } from 'react'

interface LoadingOverlayProps {
  phrases: string[]
  error?: string | null
  onRetry?: () => void
  onClose?: () => void
}

export function LoadingOverlay({ phrases, error, onRetry, onClose }: LoadingOverlayProps) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (error) return
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % phrases.length),
      2500
    )
    return () => clearInterval(timer)
  }, [phrases.length, error])

  useEffect(() => {
    if (!error || !onClose) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [error, onClose])

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-50/60 backdrop-blur-sm">
      <div className="relative flex min-h-32 w-1/3 min-w-72 flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200 bg-white px-8 py-6 text-center shadow-xl">
        {error && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        )}
        {error ? (
          <>
            <p className="text-sm font-medium text-red-600">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
              >
                Повторить
              </button>
            )}
          </>
        ) : (
          <>
            <div className="flex w-full justify-center" aria-hidden="true">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-indigo-600" />
                <span
                  className="h-2.5 w-2.5 animate-bounce rounded-full bg-indigo-600"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="h-2.5 w-2.5 animate-bounce rounded-full bg-indigo-600"
                  style={{ animationDelay: '300ms' }}
                />
              </div>
            </div>
            <p aria-live="polite" className="min-h-5 text-sm font-medium text-slate-600">
              {phrases[index]}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
