import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { Loader } from '../components/Loader'
import { TaskList } from '../components/TaskList'
import { TranscriptPane } from '../components/TranscriptPane'
import type { MeetingSummaryDetail } from '../types'

const TITLE_LENGTH = 60
const DEFAULT_TITLE = 'Резюме встречи'

function meetingTopic(summary: string): string {
  const firstSentence = summary.split(/(?<=[.!?])\s/)[0].trim()
  const topic =
    firstSentence.length > TITLE_LENGTH
      ? `${firstSentence.slice(0, TITLE_LENGTH)}…`
      : firstSentence
  return topic || DEFAULT_TITLE
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function MeetingPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<MeetingSummaryDetail | null>(null)
  const [error, setError] = useState('')
  const [showTranscript, setShowTranscript] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    api
      .getRecord(id)
      .then((data) => {
        if (cancelled) return
        setRecord(data)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setRecord(null)
        setError(err instanceof Error ? err.message : 'Не удалось загрузить запись')
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    if (record) document.title = meetingTopic(record.summary)
    return () => {
      document.title = DEFAULT_TITLE
    }
  }, [record])

  const handleDelete = () => {
    if (!id || !record || isDeleting) return
    setIsDeleting(true)
    setError('')
    api
      .deleteRecord(id)
      .then(() => navigate('/'))
      .catch((err) => {
        setIsDeleting(false)
        if (err instanceof ApiError && err.status === 404) {
          // запись уже удалена — просто уходим на главную
          navigate('/')
          return
        }
        setError('Не удалось удалить запись')
      })
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 pt-3 pb-4 sm:pt-5 sm:pb-12">
        <div className="mb-4 flex items-center gap-3">
          <Link
            to="/"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-100"
          >
            ← На главную
          </Link>
          {record && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? 'Удаление…' : 'Удалить запись'}
            </button>
          )}
        </div>

        {error && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-red-600">{error}</p>
          </section>
        )}

        {!error && !record && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <Loader />
          </section>
        )}

        {record && (
          <div
            className={
              showTranscript
                ? 'grid gap-6 lg:grid-cols-2'
                : 'mx-auto max-w-3xl'
            }
          >
            {showTranscript && (
              <TranscriptPane
                transcript={record.transcript}
                onHide={() => setShowTranscript(false)}
              />
            )}

            <div className="space-y-6">
              <section className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex h-11 items-center justify-between border-b border-slate-100 px-5">
                  <div className="text-xs text-slate-400">
                    {formatDate(record.created_at)}
                  </div>
                  {!showTranscript && (
                    <button
                      type="button"
                      onClick={() => setShowTranscript(true)}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                      Показать запись
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap px-5 py-4 leading-relaxed text-slate-700">
                  {record.summary}
                </p>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <TaskList tasks={record.tasks} />
              </section>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
