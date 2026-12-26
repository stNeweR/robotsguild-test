interface TranscriptInputProps {
  value: string
  onChange: (text: string) => void
  validationError: string
  onClearValidationError: () => void
  loading: boolean
  onSubmit: () => void
  onPaste: () => void
}

export function TranscriptInput({
  value,
  onChange,
  validationError,
  onClearValidationError,
  loading,
  onSubmit,
  onPaste,
}: TranscriptInputProps) {
  return (
    <div>
      <textarea
        id="transcript"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          if (validationError) onClearValidationError()
        }}
        placeholder="Вставьте сюда расшифровку разговора…"
        className={`field-sizing-content max-h-[75vh] min-h-96 w-full resize-none overflow-y-auto rounded-2xl border bg-white p-2 text-lg leading-loose text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-300 ${
          validationError ? 'border-red-300' : 'border-transparent'
        }`}
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPaste}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-100"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path d="M13.75 3.5h-2.75a.75.75 0 0 0 0 1.5h2.75c.69 0 1.25.56 1.25 1.25v7.5c0 .69-.56 1.25-1.25 1.25h-2.75a.75.75 0 0 0 0 1.5h2.75A2.75 2.75 0 0 0 16.5 13.75v-7.5A2.75 2.75 0 0 0 13.75 3.5Z" />
              <path d="M4 6.25c0-.69.56-1.25 1.25-1.25h2.75a.75.75 0 0 0 0-1.5H5.25A2.75 2.75 0 0 0 2.5 6.25v7.5A2.75 2.75 0 0 0 5.25 16.5h2.75a.75.75 0 0 0 0-1.5H5.25c-.69 0-1.25-.56-1.25-1.25v-7.5Z" />
              <path d="M8.75 7.25a.75.75 0 0 0-1.06 1.06L9.94 10l-2.25 2.25a.75.75 0 1 0 1.06 1.06L11 11.06l2.25 2.25a.75.75 0 1 0 1.06-1.06L12.06 10l2.25-2.25a.75.75 0 1 0-1.06-1.06L11 8.94 8.75 7.25Z" />
            </svg>
            Вставить из буфера обмена
          </button>
          <span className="text-xs text-slate-400">
            {value.length > 0 && `${value.length} символов`}
          </span>
        </div>
        <button
          type="button"
          onClick={onSubmit}
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Обработка…' : 'Получить резюме'}
        </button>
      </div>
      {validationError && <p className="mt-2 text-sm text-red-600">{validationError}</p>}
    </div>
  )
}
