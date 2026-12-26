interface TranscriptPaneProps {
  transcript: string
  onHide: () => void
}

export function TranscriptPane({ transcript, onHide }: TranscriptPaneProps) {
  return (
    <section className="relative h-full rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex h-11 items-center justify-between border-b border-slate-100 px-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Запись встречи
        </h2>
        <button
          type="button"
          onClick={onHide}
          className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
        >
          Скрыть
        </button>
      </div>
      <p className="absolute inset-x-0 bottom-0 top-11 overflow-y-auto whitespace-pre-wrap px-5 py-4 text-sm leading-relaxed text-slate-600">
        {transcript}
      </p>
    </section>
  )
}
