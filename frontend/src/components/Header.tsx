interface HeaderProps {
  historyOpen: boolean
  onToggleHistory: () => void
}

export function Header({ historyOpen, onToggleHistory }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <h1 className="text-lg font-semibold text-slate-800">Резюме встречи</h1>
        <button
          type="button"
          onClick={onToggleHistory}
          aria-expanded={historyOpen}
          className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium shadow-sm transition ${
            historyOpen
              ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z"
              clipRule="evenodd"
            />
          </svg>
          История
        </button>
      </div>
    </header>
  )
}
