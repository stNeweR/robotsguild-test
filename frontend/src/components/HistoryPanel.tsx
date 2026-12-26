import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { HistoryItem } from '../types'

interface HistoryPanelProps {
  items: HistoryItem[]
  activeId: string | null
  loading: boolean
  onLoadMore: () => void
  onClose: () => void
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function HistoryPanel({
  items,
  activeId,
  loading,
  onLoadMore,
  onClose,
}: HistoryPanelProps) {
  const sentinelRef = useRef<HTMLLIElement | null>(null)

  // подгружаем следующую страницу, когда видна предпоследняя запись
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || loading) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore()
    })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [items.length, loading, onLoadMore])

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-label="История резюме">
      <button
        type="button"
        aria-label="Закрыть историю"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/30"
      />
      <div className="absolute right-4 top-16 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:right-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            История
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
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
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
            Пока нет сохранённых резюме.
          </p>
        ) : (
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            {items.map((item, index) => (
              <li
                key={item.id}
                ref={index === items.length - 2 ? sentinelRef : undefined}
                className={`rounded-xl border p-3 transition ${
                  item.id === activeId
                    ? 'border-indigo-300 bg-indigo-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <Link to={`/meeting/${item.id}`} className="block w-full text-left">
                  <div className="mb-1 text-xs text-slate-400">
                    {formatDate(item.created_at)}
                  </div>
                  <p className="line-clamp-2 text-sm text-slate-700">
                    {item.summary_preview}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {loading && (
          <p className="mt-2 text-center text-xs text-slate-400">Загрузка…</p>
        )}
      </div>
    </div>
  )
}
