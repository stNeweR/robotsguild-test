import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { MainPage } from './pages/MainPage'
import { MeetingPage } from './pages/MeetingPage'
import { useSummarizeStore } from './store/summarizeStore'

function AppRoutes() {
  const navigate = useNavigate()
  const status = useSummarizeStore((s) => s.status)
  const resultId = useSummarizeStore((s) => s.resultId)
  const reset = useSummarizeStore((s) => s.reset)

  useEffect(() => {
    if (status === 'success' && resultId) {
      navigate(`/meeting/${resultId}`)
      reset()
    }
  }, [status, resultId, navigate, reset])

  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<MainPage />} />
        <Route path="/meeting/:id" element={<MeetingPage />} />
      </Routes>
    </ErrorBoundary>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
