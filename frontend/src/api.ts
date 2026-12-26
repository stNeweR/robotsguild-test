import type {
  HistoryItem,
  MeetingSummaryDetail,
  MeetingSummaryResult,
  SummarizeRequest,
} from './types'

interface ApiResponse<T> {
  data: T
  headers: Headers
}

async function rawRequest<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })

  if (!response.ok) {
    let message = `Ошибка сервера (${response.status})`
    try {
      const body = await response.json()
      if (typeof body.detail === 'string') {
        message = body.detail
      } else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
        message = body.detail[0].msg
      }
    } catch {
      // оставляем стандартное сообщение
    }
    throw new ApiError(message, response.status)
  }

  if (response.status === 204) {
    return { data: undefined as T, headers: response.headers }
  }
  return { data: (await response.json()) as T, headers: response.headers }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await rawRequest<T>(path, init)
  return data
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const HISTORY_PAGE_SIZE = 20

export interface HistoryPage {
  items: HistoryItem[]
  nextCursor: string | null
}

export const api = {
  summarize: (data: SummarizeRequest) =>
    request<MeetingSummaryResult>('/api/summarize', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getHistory: async (cursor?: string): Promise<HistoryPage> => {
    const params = new URLSearchParams({ limit: String(HISTORY_PAGE_SIZE) })
    if (cursor) params.set('cursor', cursor)
    const { data, headers } = await rawRequest<HistoryItem[]>(
      `/api/history?${params.toString()}`
    )
    return { items: data, nextCursor: headers.get('X-Next-Cursor') }
  },
  getRecord: (id: string) =>
    request<MeetingSummaryDetail>(`/api/history/${id}`),
  deleteRecord: (id: string) =>
    request<void>(`/api/history/${id}`, { method: 'DELETE' }),
}
