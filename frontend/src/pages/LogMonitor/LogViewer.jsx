import { useState, useEffect, useRef } from 'react'
import { useLogs } from '../../hooks/useLogs'
import { useSocket } from '../../hooks/useSocket'
import { getLogContent, exportLogs } from '../../api/logs'
import LogEventRow from './LogEventRow'
import LoadingSpinner from '../../components/shared/LoadingSpinner'
import { Download, ChevronLeft, ChevronRight, FileCode, List, RefreshCw } from 'lucide-react'

const PAGE_SIZE = 100

export default function LogViewer({ selectedPath, filters, liveStream }) {
  const [page, setPage] = useState(0)
  const [liveEvents, setLiveEvents] = useState([])
  const [viewMode, setViewMode] = useState('events') // 'events' | 'raw'
  const [rawContent, setRawContent] = useState(null)
  const [rawLoading, setRawLoading] = useState(false)
  const [rawError, setRawError] = useState(null)
  const bottomRef = useRef(null)
  const { subscribe, on } = useSocket()

  const queryFilters = { ...filters, path: selectedPath, limit: PAGE_SIZE, skip: page * PAGE_SIZE }
  const { events, loading, error, total, refetch } = useLogs(queryFilters)

  // Auto switch to raw view if a log file is selected
  const isFile = Boolean(selectedPath && /\.(log|txt|json|jsonl)$/i.test(selectedPath))

  // Reset page on filter change
  useEffect(() => { setPage(0) }, [JSON.stringify(filters), selectedPath])

  // Fetch raw content when raw view is active or file is selected
  useEffect(() => {
    if (!selectedPath || !isFile) {
      setRawContent(null)
      return
    }
    setRawLoading(true)
    setRawError(null)
    getLogContent(selectedPath)
      .then(res => {
        const text = typeof res.data === 'string' ? res.data : (res.data?.content || JSON.stringify(res.data, null, 2))
        setRawContent(text)
      })
      .catch(err => setRawError(err.message || 'Failed to fetch raw file'))
      .finally(() => setRawLoading(false))
  }, [selectedPath, isFile])

  // Live stream socket subscription
  useEffect(() => {
    if (!liveStream || !selectedPath) return
    subscribe(selectedPath)
    const off = on('log-event', (evt) => {
      setLiveEvents(prev => [...prev.slice(-500), evt])
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    })
    return off
  }, [liveStream, selectedPath, subscribe, on])

  // Reset live events when stream toggles off
  useEffect(() => { if (!liveStream) setLiveEvents([]) }, [liveStream])

  const displayEvents = liveStream ? [...events, ...liveEvents] : events
  const totalPages = Math.ceil(total / PAGE_SIZE)

  const handleDownload = async () => {
    try {
      if (isFile && selectedPath) {
        const res = await getLogContent(selectedPath)
        const data = typeof res.data === 'string' ? res.data : (res.data?.content ?? JSON.stringify(res.data, null, 2))
        const blob = new Blob([data], { type: 'text/plain' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${selectedPath.replace(/[\\/]/g, '_')}`
        a.click()
        window.URL.revokeObjectURL(url)
      } else {
        const res = await exportLogs(queryFilters)
        const blob = res.data instanceof Blob ? res.data : new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `logs-export-${Date.now()}.json`
        a.click()
        window.URL.revokeObjectURL(url)
      }
    } catch (e) {
      console.error('Download failed', e)
    }
  }

  return (
    <div className="flex-1 overflow-auto flex flex-col">
      {/* Controls bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-[#1a1f2e] flex-shrink-0">
        <div className="text-xs text-gray-500 flex items-center gap-3">
          {selectedPath ? (
            <span className="font-mono text-gray-400 truncate max-w-md">{selectedPath}</span>
          ) : 'Select a log folder or file from the tree'}
          {!liveStream && total > 0 && viewMode === 'events' && <span className="ml-1">· {total} events</span>}
          {liveStream && <span className="text-red-400">● Streaming {liveEvents.length} new events</span>}
        </div>
        <div className="flex items-center gap-2">
          {isFile && (
            <div className="flex items-center bg-gray-800 rounded p-0.5 text-xs mr-2">
              <button
                onClick={() => setViewMode('events')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  viewMode === 'events' ? 'bg-cyan-900/60 text-cyan-300' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <List size={11} /> Events
              </button>
              <button
                onClick={() => setViewMode('raw')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  viewMode === 'raw' ? 'bg-cyan-900/60 text-cyan-300' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <FileCode size={11} /> Raw Content
              </button>
            </div>
          )}
          <button onClick={refetch} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-200 px-2 py-1 bg-gray-800 rounded" title="Refresh events">
            <RefreshCw size={11} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          {(selectedPath || displayEvents.length > 0) && (
            <button onClick={handleDownload} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-200 px-2 py-1 bg-gray-800 rounded">
              <Download size={11} /> {isFile ? 'Download File' : 'Export JSON'}
            </button>
          )}
          {!liveStream && totalPages > 1 && viewMode === 'events' && (
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <button onClick={() => setPage(p => Math.max(0, p-1))} disabled={page === 0} className="p-1 hover:text-gray-200 disabled:opacity-30">
                <ChevronLeft size={12} />
              </button>
              <span>{page + 1}/{totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages-1, p+1))} disabled={page >= totalPages-1} className="p-1 hover:text-gray-200 disabled:opacity-30">
                <ChevronRight size={12} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Raw file view mode */}
      {viewMode === 'raw' && isFile && (
        <div className="flex-1 overflow-auto bg-[#0a0d14] p-4 font-mono text-xs text-gray-300">
          {rawLoading && <LoadingSpinner message="Loading raw file..." />}
          {rawError && <div className="text-red-400 p-2">Error: {rawError}</div>}
          {!rawLoading && !rawError && rawContent && (
            <pre className="whitespace-pre-wrap leading-relaxed select-text">{rawContent}</pre>
          )}
        </div>
      )}

      {/* Structured table view mode */}
      {(viewMode === 'events' || !isFile) && (
        <>
          {loading && <LoadingSpinner message="Loading logs..." />}
          {error && <div className="p-4 text-xs text-red-400">Error: {error}</div>}
          {!loading && !error && displayEvents.length === 0 && (
            <div className="p-8 text-center text-gray-500 text-sm">
              {selectedPath ? 'No log events found for this selection.' : 'Select a log source from the tree to begin.'}
            </div>
          )}
          {displayEvents.length > 0 && (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#111827] z-10">
                  <tr className="text-gray-500 border-b border-gray-700 text-left">
                    <th className="px-2 py-2 whitespace-nowrap">Timestamp</th>
                    <th className="px-2 py-2">Label</th>
                    <th className="px-2 py-2">Hostname</th>
                    <th className="px-2 py-2">OS</th>
                    <th className="px-2 py-2">Category</th>
                    <th className="px-2 py-2">Severity</th>
                    <th className="px-2 py-2">Source</th>
                    <th className="px-2 py-2">Technique</th>
                    <th className="px-2 py-2">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {displayEvents.map((evt, i) => (
                    <LogEventRow key={evt._id || `${i}-${evt.timestamp}`} event={evt} />
                  ))}
                </tbody>
              </table>
              <div ref={bottomRef} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
