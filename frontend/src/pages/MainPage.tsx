import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { Header } from '../components/Header'
import { HistoryPanel } from '../components/HistoryPanel'
import { LoadingOverlay } from '../components/LoadingOverlay'
import { TranscriptInput } from '../components/TranscriptInput'
import { useSummarizeStore } from '../store/summarizeStore'
import type { HistoryItem } from '../types'

const DEFAULT_TITLE = 'Резюме встречи'

const LOADING_PHRASES = [
  'разбираем ваш разговор…',
  'думаем, кто что должен сделать…',
  'планируем новогодний корпоратив…',
  'считаем, сколько раз сказали «ну короче»…',
  'ищем, кто забыл про дедлайн…',
]

export function MainPage() {
  const [text, setText] = useState('')
  const [validationError, setValidationError] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const nextCursorRef = useRef<string | null>(null)
  const hasMoreRef = useRef(true)
  const historyLoadingRef = useRef(false)

  const status = useSummarizeStore((s) => s.status)
  const error = useSummarizeStore((s) => s.error)
  const start = useSummarizeStore((s) => s.start)
  const reset = useSummarizeStore((s) => s.reset)

  const loadMore = useCallback(async () => {
    if (historyLoadingRef.current || !hasMoreRef.current) return
    historyLoadingRef.current = true
    setHistoryLoading(true)
    const cursor = nextCursorRef.current
    try {
      const page = await api.getHistory(cursor ?? undefined)
      nextCursorRef.current = page.nextCursor
      hasMoreRef.current = page.nextCursor !== null
      setHistory((prev) => (cursor ? [...prev, ...page.items] : page.items))
    } catch {
      // история недоступна — не мешаем основному сценарию
    } finally {
      historyLoadingRef.current = false
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isHistoryOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsHistoryOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isHistoryOpen])

  useEffect(() => {
    document.title = DEFAULT_TITLE
    loadMore()
  }, [loadMore])

  // сброс истории и подсветка свежей записи по готовности обработки
  useEffect(() => {
    if (status !== 'success') return
    nextCursorRef.current = null
    hasMoreRef.current = true
    api
      .getHistory()
      .then((page) => {
        nextCursorRef.current = page.nextCursor
        hasMoreRef.current = page.nextCursor !== null
        setHistory(page.items)
        if (page.items.length > 0) setActiveId(page.items[0].id)
      })
      .catch(() => {})
  }, [status])

  const handleSubmit = useCallback(() => {
    if (!text.trim()) {
      setValidationError('Введите текст встречи')
      return
    }
    setValidationError('')
    start(text)
  }, [text, start])

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const pasted = await navigator.clipboard.readText()
      if (!pasted.trim()) {
        setValidationError('Буфер обмена пуст')
        return
      }
      setText(pasted)
      setValidationError('')
    } catch {
      setValidationError(
        'Не удалось прочитать буфер обмена. Разрешите доступ или вставьте текст вручную'
      )
    }
  }, [])

  return (
    <main className="min-h-screen bg-slate-50">
      <Header
        historyOpen={isHistoryOpen}
        onToggleHistory={() => setIsHistoryOpen((open) => !open)}
      />

      {isHistoryOpen && (
        <HistoryPanel
          items={history}
          activeId={activeId}
          loading={historyLoading}
          onLoadMore={loadMore}
          onClose={() => setIsHistoryOpen(false)}
        />
      )}

      {status === 'loading' && <LoadingOverlay phrases={LOADING_PHRASES} />}
      {status === 'error' && (
        <LoadingOverlay
          phrases={LOADING_PHRASES}
          error={error}
          onRetry={handleSubmit}
          onClose={reset}
        />
      )}

      <div className="mx-auto max-w-7xl px-4 pt-3 pb-8 sm:pt-5 sm:pb-12">
        <TranscriptInput
          value={text}
          onChange={setText}
          validationError={validationError}
          onClearValidationError={() => setValidationError('')}
          loading={status === 'loading'}
          onSubmit={handleSubmit}
          onPaste={handlePasteFromClipboard}
        />
      </div>
    </main>
  )
}
