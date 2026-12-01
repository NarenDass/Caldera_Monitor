import { useState, useEffect, useCallback } from 'react'
import TopBar from '../../components/layout/TopBar'
import { useSocket } from '../../hooks/useSocket'
import {
  getDatasetOverview,
  startDatasetSession,
  stopDatasetSession,
  saveNormalSession,
  getOperationBreakdown,
  saveOperationDataset,
  updateLogLabel,
} from '../../api/dataset'
import { getOperations } from '../../api/operations'
import { formatTimestamp } from '../../utils/formatters'
import {
  Database,
  Play,
  Square,
  Save,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Terminal,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'

const LABEL_BADGES = {
  attack: 'bg-rose-950/70 text-rose-300 border border-rose-800',
  normal: 'bg-emerald-950/70 text-emerald-300 border border-emerald-800',
  background: 'bg-amber-950/60 text-amber-300 border border-amber-800',
  unclassified: 'bg-gray-800 text-gray-400 border border-gray-700',
}

export default function DatasetMapper() {
  const { connected } = useSocket()
  const [overview, setOverview] = useState(null)
  const [operations, setOperations] = useState([])
  const [selectedOpId, setSelectedOpId] = useState('')
  const [breakdown, setBreakdown] = useState(null)
  const [expandedSteps, setExpandedSteps] = useState({})
  const [activeTab, setActiveTab] = useState('attack_steps') // 'attack_steps' | 'background'
  const [baselineName, setBaselineName] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  const loadOverview = useCallback(async () => {
    try {
      const res = await getDatasetOverview()
      setOverview(res.data)
      const ops = res.data?.operations || []
      setOperations(ops)
      if (!selectedOpId && ops.length > 0) {
        setSelectedOpId(ops[0].operationId)
      }
    } catch (e) {
      setNotice({ ok: false, text: `Failed to load overview: ${e.message}` })
    }
  }, [selectedOpId])

  useEffect(() => {
    loadOverview()
  }, [loadOverview])

  const loadBreakdown = useCallback(async (opId, refresh = false) => {
    if (!opId) return
    setBusy(true)
    try {
      const res = await getOperationBreakdown(opId, refresh)
      setBreakdown(res.data)
    } catch (e) {
      setNotice({ ok: false, text: `Failed to load operation breakdown: ${e.response?.data?.error || e.message}` })
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    if (selectedOpId) loadBreakdown(selectedOpId, false)
  }, [selectedOpId, loadBreakdown])

  const handleSyncCalderaOps = async () => {
    setBusy(true)
    setNotice(null)
    try {
      const res = await getOperations(true)
      const ops = res.data?.operations || []
      setOperations(ops)
      if (!selectedOpId && ops.length > 0) setSelectedOpId(ops[0].operationId)
      setNotice({ ok: true, text: `Synced ${ops.length} operation(s) from CALDERA` })
      await loadOverview()
    } catch (e) {
      setNotice({ ok: false, text: `Sync failed: ${e.message}` })
    } finally {
      setBusy(false)
    }
  }

  const handleStartNormal = async () => {
    setBusy(true)
    setNotice(null)
    try {
      const name = baselineName.trim() || `normal-baseline-${new Date().toISOString().slice(0, 16)}`
      await startDatasetSession({ name, mode: 'normal' })
      setBaselineName('')
      setNotice({ ok: true, text: `Started normal baseline capture: "${name}". All incoming VM logs are now tagged as normal.` })
      await loadOverview()
    } catch (e) {
      setNotice({ ok: false, text: e.response?.data?.error || e.message })
    } finally {
      setBusy(false)
    }
  }

  const handleStopSession = async (sessionId) => {
    setBusy(true)
    try {
      await stopDatasetSession(sessionId)
      setNotice({ ok: true, text: 'Stopped active baseline session and finalized normal log tags.' })
      await loadOverview()
    } catch (e) {
      setNotice({ ok: false, text: e.message })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveNormal = async (sessionId) => {
    setBusy(true)
    try {
      const res = await saveNormalSession(sessionId)
      const s = res.data?.summary
      setNotice({
        ok: true,
        text: `Saved normal dataset (${s?.counts?.total || 0} total: Win11=${s?.counts?.win11Normal || 0}, Ubuntu=${s?.counts?.ubuntuNormal || 0}) -> ${s?.outputDirectory}`,
      })
      await loadOverview()
    } catch (e) {
      setNotice({ ok: false, text: e.response?.data?.error || e.message })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveOperation = async () => {
    if (!selectedOpId) return
    setBusy(true)
    setNotice(null)
    try {
      const res = await saveOperationDataset(selectedOpId)
      const s = res.data?.summary
      setNotice({
        ok: true,
        text: `Saved operation dataset -> ${s?.outputDirectory} (Attack: ${s?.counts?.attackTotal}, Win11: ${s?.counts?.win11Attack}, Ubuntu: ${s?.counts?.ubuntuAttack}, Background: ${s?.counts?.backgroundDuringOp})`,
      })
      await loadBreakdown(selectedOpId, false)
      await loadOverview()
    } catch (e) {
      setNotice({ ok: false, text: e.response?.data?.error || e.message })
    } finally {
      setBusy(false)
    }
  }

  const handleRelabel = async (logId, newLabel) => {
    try {
      await updateLogLabel(logId, { label: newLabel, operationId: selectedOpId })
      await loadBreakdown(selectedOpId, false)
      await loadOverview()
    } catch (e) {
      setNotice({ ok: false, text: `Failed to update label: ${e.message}` })
    }
  }

  const toggleStep = (key) => {
    setExpandedSteps((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const counts = overview?.labelCounts || { normal: 0, attack: 0, background: 0, unclassified: 0 }
  const activeSession = overview?.activeSession
  const normalSessions = (overview?.sessions || []).filter((s) => s.mode === 'normal')

  return (
    <div className="flex flex-col h-full bg-[#0f1117]">
      <TopBar title="Dataset Separation & Attack-to-Log Mapper" connected={connected} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {notice && (
          <div className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs border ${
            notice.ok ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300' : 'bg-red-950/40 border-red-800 text-red-300'
          }`}>
            {notice.ok ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            <span className="break-all">{notice.text}</span>
          </div>
        )}

        {/* Dataset Label Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-400">Attack Logs (Attributed)</div>
            <div className="text-2xl font-bold text-rose-400 mt-1">{counts.attack}</div>
          </div>
          <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-400">Normal Logs (Baseline)</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">{counts.normal}</div>
          </div>
          <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-400">Background Noise (During Op)</div>
            <div className="text-2xl font-bold text-amber-300 mt-1">{counts.background}</div>
          </div>
          <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-400">Unclassified Logs</div>
            <div className="text-2xl font-bold text-gray-300 mt-1">{counts.unclassified}</div>
          </div>
        </div>

        {/* Step 1: Normal Baseline Collection */}
        <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Database size={16} className="text-emerald-400" />
                Step 1: Normal Baseline Collection (Run with NO active CALDERA attacks)
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Start a baseline session while running normal Windows 11 &amp; Ubuntu activity, then stop and save clean normal logs.
              </p>
            </div>
            {activeSession?.mode === 'normal' ? (
              <button
                onClick={() => handleStopSession(activeSession.sessionId)}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-800 hover:bg-red-700 text-white rounded text-xs font-medium"
              >
                <Square size={12} /> Stop Active Baseline ({activeSession.name})
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  value={baselineName}
                  onChange={(e) => setBaselineName(e.target.value)}
                  placeholder="Baseline name (e.g. win11_ubuntu_idle)"
                  className="bg-[#111827] border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-200 w-64 focus:outline-none focus:border-emerald-700"
                />
                <button
                  onClick={handleStartNormal}
                  disabled={busy}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded text-xs font-medium"
                >
                  <Play size={12} /> Start Normal Baseline
                </button>
              </div>
            )}
          </div>

          {normalSessions.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-500 border-b border-gray-800 text-left">
                    <th className="py-1.5 pr-3">Session Name</th>
                    <th className="py-1.5 pr-3">Status</th>
                    <th className="py-1.5 pr-3">Started</th>
                    <th className="py-1.5 pr-3">Saved Dataset Path</th>
                    <th className="py-1.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {normalSessions.slice(0, 5).map((s) => (
                    <tr key={s.sessionId} className="border-b border-gray-800/50 text-gray-300">
                      <td className="py-2 pr-3 font-medium">{s.name}</td>
                      <td className="py-2 pr-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] ${s.status === 'active' ? 'bg-emerald-900/50 text-emerald-300' : 'bg-gray-800 text-gray-400'}`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-mono text-gray-400">{formatTimestamp(s.startTime)}</td>
                      <td className="py-2 pr-3 font-mono text-gray-400 truncate max-w-xs">{s.savedPath || '—'}</td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => handleSaveNormal(s.sessionId)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded text-xs"
                        >
                          <Save size={11} /> Save Normal Files
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Step 2: Per-Operation Attack-to-Log Mapper */}
        <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3 border-b border-gray-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Terminal size={16} className="text-cyan-400" />
                Step 2: Per-Operation Attack Attribution (Which Attack Generated Which Logs)
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Sync operations from CALDERA, separate process-tree attack logs from background OS noise, inspect Technique → Log mappings, and save per operation.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedOpId}
                onChange={(e) => setSelectedOpId(e.target.value)}
                className="bg-[#111827] border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-200 min-w-[220px]"
              >
                <option value="">Select an operation...</option>
                {operations.map((op) => (
                  <option key={op.operationId} value={op.operationId}>
                    {op.name || op.operationId} ({op.status || 'unknown'})
                  </option>
                ))}
              </select>
              <button
                onClick={handleSyncCalderaOps}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded text-xs"
              >
                <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> Sync CALDERA Ops
              </button>
              <button
                onClick={() => loadBreakdown(selectedOpId, true)}
                disabled={!selectedOpId || busy}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-800 hover:bg-cyan-700 disabled:opacity-40 text-white rounded text-xs font-medium"
              >
                <RefreshCw size={12} /> Correlate &amp; Separate
              </button>
              <button
                onClick={handleSaveOperation}
                disabled={!selectedOpId || busy}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-800 hover:bg-rose-700 disabled:opacity-40 text-white rounded text-xs font-medium"
              >
                <Save size={12} /> Save Operation Dataset
              </button>
            </div>
          </div>

          {breakdown && (
            <div className="space-y-4">
              {/* Operation counts */}
              <div className="flex items-center gap-4 flex-wrap text-xs bg-[#111827] p-3 rounded border border-gray-800">
                <div>
                  <span className="text-gray-500">Operation:</span>{' '}
                  <span className="text-white font-semibold">{breakdown.operation?.name}</span>
                </div>
                <div>
                  <span className="text-gray-500">Attack Logs:</span>{' '}
                  <span className="text-rose-400 font-bold">{breakdown.counts?.attack || 0}</span>
                </div>
                <div>
                  <span className="text-gray-500">Background Noise:</span>{' '}
                  <span className="text-amber-300 font-bold">{breakdown.counts?.background || 0}</span>
                </div>
                {Object.entries(breakdown.counts?.byHost || {}).map(([host, c]) => (
                  <div key={host} className="font-mono text-gray-400">
                    {host}: <span className="text-rose-300">{c.attack} atk</span> / <span className="text-amber-200">{c.background} bg</span>
                  </div>
                ))}
                {breakdown.operation?.datasetPath && (
                  <div className="ml-auto font-mono text-emerald-400 truncate max-w-md" title={breakdown.operation.datasetPath}>
                    Saved: {breakdown.operation.datasetPath}
                  </div>
                )}
              </div>

              {/* Tabs */}
              <div className="flex gap-2 border-b border-gray-800 pb-2 text-xs">
                <button
                  onClick={() => setActiveTab('attack_steps')}
                  className={`px-3 py-1.5 rounded ${activeTab === 'attack_steps' ? 'bg-cyan-900/50 text-cyan-300 border border-cyan-800' : 'text-gray-400 hover:text-gray-200'}`}
                >
                  Executed Attacks → Generated Logs ({breakdown.attackSteps?.length || 0} steps)
                </button>
                <button
                  onClick={() => setActiveTab('background')}
                  className={`px-3 py-1.5 rounded ${activeTab === 'background' ? 'bg-amber-900/40 text-amber-300 border border-amber-800' : 'text-gray-400 hover:text-gray-200'}`}
                >
                  Background Logs During Operation ({breakdown.backgroundLogs?.length || 0})
                </button>
              </div>

              {/* Tab 1: Attack Steps -> Logs */}
              {activeTab === 'attack_steps' && (
                <div className="space-y-2">
                  {(breakdown.attackSteps || []).length === 0 ? (
                    <div className="text-xs text-gray-500 italic p-4 text-center">
                      No CALDERA links found for this operation yet. Make sure CALDERA ({'172.24.16.101:8888'}) is reachable and click &ldquo;Correlate &amp; Separate&rdquo;.
                    </div>
                  ) : (
                    breakdown.attackSteps.map((step, idx) => {
                      const key = step.linkId || `${step.techniqueId}-${idx}`
                      const isOpen = !!expandedSteps[key]
                      return (
                        <div key={key} className="bg-[#111827] border border-gray-800 rounded-lg overflow-hidden">
                          <div
                            onClick={() => toggleStep(key)}
                            className="flex items-center justify-between px-4 py-2.5 cursor-pointer hover:bg-gray-800/40 text-xs gap-3"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isOpen ? <ChevronDown size={14} className="text-gray-400 flex-shrink-0" /> : <ChevronRight size={14} className="text-gray-400 flex-shrink-0" />}
                              <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 font-mono uppercase text-[10px]">
                                {step.tactic}
                              </span>
                              <span className="font-mono text-cyan-400 font-semibold">{step.techniqueId || '—'}</span>
                              <span className="text-gray-200 font-medium truncate">{step.abilityName || step.techniqueName}</span>
                              <span className="font-mono text-gray-500">[{step.hostname}]</span>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${step.status === 'success' ? 'bg-emerald-950 text-emerald-300' : 'bg-red-950 text-red-300'}`}>
                                {step.status}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-rose-950/70 text-rose-300 font-mono text-[11px]">
                                {step.logCount} log(s)
                              </span>
                            </div>
                          </div>

                          {isOpen && (
                            <div className="border-t border-gray-800 p-4 space-y-3 bg-[#0a0d14] text-xs">
                              {step.command && (
                                <div>
                                  <div className="text-gray-500 uppercase text-[10px] font-semibold mb-1">Executed Command (PID: {step.pid || 'N/A'})</div>
                                  <pre className="bg-black/50 p-2 rounded font-mono text-cyan-300 overflow-x-auto">{step.command}</pre>
                                </div>
                              )}
                              {step.output && (
                                <div>
                                  <div className="text-gray-500 uppercase text-[10px] font-semibold mb-1">CALDERA Agent Output</div>
                                  <pre className="bg-black/50 p-2 rounded font-mono text-gray-400 max-h-32 overflow-auto">{step.output}</pre>
                                </div>
                              )}
                              <div>
                                <div className="text-gray-500 uppercase text-[10px] font-semibold mb-1">
                                  VM Logs Generated by This Attack ({step.logs.length})
                                </div>
                                {step.logs.length === 0 ? (
                                  <div className="text-gray-500 italic">No logs attributed to this step yet.</div>
                                ) : (
                                  <div className="overflow-x-auto max-h-72 border border-gray-800 rounded">
                                    <table className="w-full text-[11px]">
                                      <thead className="bg-[#111827] text-gray-500 text-left">
                                        <tr>
                                          <th className="px-2 py-1.5">Time</th>
                                          <th className="px-2 py-1.5">Source / EventID</th>
                                          <th className="px-2 py-1.5">PID / PPID</th>
                                          <th className="px-2 py-1.5">Process / Command</th>
                                          <th className="px-2 py-1.5">Message</th>
                                          <th className="px-2 py-1.5">Label</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {step.logs.map((l) => (
                                          <tr key={l._id} className="border-t border-gray-800/60 text-gray-300">
                                            <td className="px-2 py-1 font-mono whitespace-nowrap text-gray-400">{formatTimestamp(l.timestamp)}</td>
                                            <td className="px-2 py-1 font-mono whitespace-nowrap">{l.source} {l.eventId ? `(#${l.eventId})` : ''}</td>
                                            <td className="px-2 py-1 font-mono whitespace-nowrap">{l.pid ?? '—'} / {l.ppid ?? '—'}</td>
                                            <td className="px-2 py-1 font-mono max-w-xs truncate text-cyan-300" title={l.commandLine || l.processName}>
                                              {l.commandLine || l.processName || '—'}
                                            </td>
                                            <td className="px-2 py-1 max-w-sm truncate" title={l.message}>{l.message}</td>
                                            <td className="px-2 py-1 whitespace-nowrap">
                                              <button
                                                onClick={() => handleRelabel(l._id, 'background')}
                                                className="text-[10px] px-1.5 py-0.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded"
                                                title="Move to background noise"
                                              >
                                                Mark BG
                                              </button>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              )}

              {/* Tab 2: Background Noise */}
              {activeTab === 'background' && (
                <div className="overflow-x-auto max-h-96 border border-gray-800 rounded">
                  <table className="w-full text-xs">
                    <thead className="bg-[#111827] text-gray-500 text-left sticky top-0">
                      <tr>
                        <th className="px-2 py-2">Time</th>
                        <th className="px-2 py-2">Host</th>
                        <th className="px-2 py-2">Source</th>
                        <th className="px-2 py-2">PID</th>
                        <th className="px-2 py-2">Label</th>
                        <th className="px-2 py-2">Message</th>
                        <th className="px-2 py-2">Override</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(breakdown.backgroundLogs || []).slice(0, 200).map((l) => (
                        <tr key={l._id} className="border-t border-gray-800/60 text-gray-300">
                          <td className="px-2 py-1.5 font-mono whitespace-nowrap text-gray-400">{formatTimestamp(l.timestamp)}</td>
                          <td className="px-2 py-1.5 font-mono">{l.hostname}</td>
                          <td className="px-2 py-1.5 text-gray-400">{l.source}</td>
                          <td className="px-2 py-1.5 font-mono">{l.pid ?? '—'}</td>
                          <td className="px-2 py-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${LABEL_BADGES[l.label] || LABEL_BADGES.unclassified}`}>
                              {l.label}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 max-w-md truncate" title={l.message}>{l.message}</td>
                          <td className="px-2 py-1.5 whitespace-nowrap">
                            <button
                              onClick={() => handleRelabel(l._id, 'attack')}
                              className="text-[10px] px-2 py-0.5 bg-rose-900/60 hover:bg-rose-800 text-rose-200 rounded"
                            >
                              Mark Attack
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
