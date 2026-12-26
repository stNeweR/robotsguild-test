export interface MeetingTask {
  title: string
  responsible: string | null
  customer?: string | null
  deadline: string | null
}

export interface MeetingSummaryResult {
  id: string
  created_at: string
  summary: string
  tasks: MeetingTask[]
}

export interface MeetingSummaryDetail extends MeetingSummaryResult {
  transcript: string
}

export interface HistoryItem {
  id: string
  created_at: string
  transcript_preview: string
  summary_preview: string
}

export interface SummarizeRequest {
  text: string
}
