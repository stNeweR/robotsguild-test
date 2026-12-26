import type {
  HistoryItem,
  MeetingSummaryDetail,
  MeetingSummaryResult,
  SummarizeRequest,
} from './types'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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
    }
    throw new ApiError(message, response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const api = {
  summarize: (data: SummarizeRequest) =>
    request<MeetingSummaryResult>('/api/summarize', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getHistory: () => request<HistoryItem[]>('/api/history'),
  getRecord: (id: string) =>
    request<MeetingSummaryDetail>(`/api/history/${id}`),
  deleteRecord: (id: string) =>
    request<void>(`/api/history/${id}`, { method: 'DELETE' }),
}
