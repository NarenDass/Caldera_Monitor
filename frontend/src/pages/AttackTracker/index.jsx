import { useState, useEffect } from 'react'
import { useTechniques } from '../../hooks/useTechniques'
import { getStats } from '../../api/techniques'
import { getAgents } from '../../api/agents'
import { getTargets } from '../../api/targets'
import TopBar from '../../components/layout/TopBar'
import SearchInput from '../../components/shared/SearchInput'
import FilterDropdown from '../../components/shared/FilterDropdown'
import AttackLauncher from './AttackLauncher'
import CoverageStats from './CoverageStats'
import TacticAccordion from './TacticAccordion'
import { useSocket } from '../../hooks/useSocket'
import { TARGETS } from '../../utils/constants'

const TACTICS = [
  { id: 'TA0043', name: 'Reconnaissance' },
  { id: 'TA0042', name: 'Resource Development' },
  { id: 'TA0001', name: 'Initial Access' },
  { id: 'TA0002', name: 'Execution' },
  { id: 'TA0003', name: 'Persistence' },
  { id: 'TA0004', name: 'Privilege Escalation' },
  { id: 'TA0005', name: 'Stealth' },
  { id: 'TA0112', name: 'Defense Impairment' },
  { id: 'TA0006', name: 'Credential Access' },
  { id: 'TA0007', name: 'Discovery' },
  { id: 'TA0008', name: 'Lateral Movement' },
  { id: 'TA0009', name: 'Collection' },
  { id: 'TA0011', name: 'Command and Control' },
  { id: 'TA0010', name: 'Exfiltration' },
  { id: 'TA0040', name: 'Impact' },
]

export default function AttackTracker() {
  const [filters, setFilters] = useState({ search: '', tactic: '', platform: '', status: '' })
  const [stats, setStats] = useState(null)
  const [agents, setAgents] = useState([])
  const [targetsList, setTargetsList] = useState(TARGETS)
  const [showLauncher, setShowLauncher] = useState(false)
  const { data: techniques, loading, refetch } = useTechniques(filters)
  const { connected, on } = useSocket()

  useEffect(() => {
    getStats().then(r => setStats(r.data)).catch(() => {})
    getAgents().then(r => setAgents(r.data?.agents || [])).catch(() => {})
    getTargets().then(r => {
      if (r.data?.targets?.length) setTargetsList(r.data.targets)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    const unsub = on('technique-update', () => {
      refetch()
      getStats().then(r => setStats(r.data)).catch(() => {})
    })
    return unsub
  }, [on, refetch])

  // Group techniques by tactic and keep exact ATT&CK Matrix order (matrixOrder -> name)
  const byTactic = TACTICS.map(t => ({
    ...t,
    techniques: techniques
      .filter(tech => tech.tacticId === t.id)
      .sort((a, b) => {
        const orderDiff = (a.matrixOrder ?? 9999) - (b.matrixOrder ?? 9999)
        if (orderDiff !== 0) return orderDiff
        return String(a.name || '').localeCompare(String(b.name || ''))
      })
  }))

  return (
    <div className="flex flex-col h-full">
      <TopBar title="MITRE ATT&CK Technique Tracker" connected={connected} />
      <div className="flex flex-1 overflow-hidden">
        {/* Left tactic sidebar */}
        <div className="w-56 bg-[#111827] border-r border-gray-800 overflow-y-auto flex-shrink-0 p-2">
          <div className="text-xs text-gray-500 uppercase font-semibold px-2 py-2">Tactics</div>
          {byTactic.map((t, idx) => (
            <button key={t.id}
              onClick={() => setFilters(f => ({ ...f, tactic: f.tactic === t.id ? '' : t.id }))}
              className={`w-full text-left px-3 py-2 rounded text-xs mb-0.5 transition-colors ${
                filters.tactic === t.id ? 'bg-cyan-900/40 text-cyan-400' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
              }`}>
              <div className="font-medium">{idx + 1}. {t.name}</div>
              <div className="text-gray-600 font-mono">{t.id} · {t.techniques.length} techniques</div>
            </button>
          ))}
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <SearchInput placeholder="Search techniques..." value={filters.search} onChange={v => setFilters(f => ({ ...f, search: v }))} />
            <FilterDropdown label="Platform" value={filters.platform} onChange={v => setFilters(f => ({ ...f, platform: v }))}
              options={[{ value: '', label: 'All Platforms' }, { value: 'Linux', label: 'Linux' }, { value: 'Windows', label: 'Windows' }, { value: 'macOS', label: 'macOS' }, { value: 'Containers', label: 'Containers' }]} />
            <FilterDropdown label="Status" value={filters.status} onChange={v => setFilters(f => ({ ...f, status: v }))}
              options={[{ value: '', label: 'All Statuses' }, { value: 'successful', label: 'Successful' }, { value: 'failed', label: 'Failed' }, { value: 'running', label: 'Running' }, { value: 'not_started', label: 'Not Started' }]} />
            <button onClick={() => setShowLauncher(s => !s)}
              className="ml-auto px-4 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-white rounded text-xs font-medium transition-colors">
              {showLauncher ? 'Hide' : 'Launch Attack'}
            </button>
          </div>

          {/* Attack launcher panel */}
          {showLauncher && <AttackLauncher agents={agents} onComplete={refetch} />}

          {/* Coverage stats */}
          {stats && <CoverageStats stats={stats} />}

          {/* Target header + technique table */}
          <div className="bg-[#1a1f2e] rounded-lg border border-gray-800 overflow-hidden">
            <div className="grid grid-cols-[1fr_auto] border-b border-gray-800">
              <div className="px-4 py-2 text-xs text-gray-500 font-semibold uppercase">Technique</div>
              <div className="flex border-l border-gray-800">
                {targetsList.map(t => (
                  <div key={t.hostname} className="w-28 px-2 py-2 text-xs text-gray-500 text-center border-l border-gray-800 font-mono truncate" title={t.hostname}>
                    {t.name || t.hostname}
                  </div>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-gray-500 text-sm">Loading techniques...</div>
            ) : byTactic.filter(t => !filters.tactic || t.id === filters.tactic).map(tactic => (
              <TacticAccordion key={tactic.id} tactic={tactic} targets={targetsList} onUpdate={refetch} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
