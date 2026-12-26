import { create } from 'zustand'
import { api } from '../api'

export type SummarizeStatus = 'idle' | 'loading' | 'success' | 'error'

interface SummarizeState {
  status: SummarizeStatus
  error: string
  resultId: string | null
  start: (text: string) => void
  reset: () => void
}

let abortController: AbortController | null = null

export const useSummarizeStore = create<SummarizeState>()((set) => ({
  status: 'idle',
  error: '',
  resultId: null,

  start: (text) => {
    abortController?.abort()
    abortController = new AbortController()
    const controller = abortController
    set({ status: 'loading', error: '', resultId: null })

    api
      .summarize({ text })
      .then((data) => {
        if (controller.signal.aborted) return
        set({ status: 'success', resultId: data.id })
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        set({
          status: 'error',
          error: err instanceof Error ? err.message : 'Не удалось обработать текст встречи',
        })
      })
  },

  reset: () => set({ status: 'idle', error: '', resultId: null }),
}))
