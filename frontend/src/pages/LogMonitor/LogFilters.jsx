import { useState, useEffect } from 'react'
import SearchInput from '../../components/shared/SearchInput'
import FilterDropdown from '../../components/shared/FilterDropdown'
import { Download, Radio } from 'lucide-react'
import { exportLogs } from '../../api/logs'
import { getTargets } from '../../api/targets'

export default function LogFilters({ filters, onChange, liveStream, onToggleStream }) {
  const [exportFormat, setExportFormat] = useState('jsonl')
  const [hostOptions, setHostOptions] = useState([
    { value: '', label: 'All Target Hosts' },
    { value: 'ubuntu', label: 'ubuntu (Ubuntu VM)' },
    { value: 'Windows11', label: 'Windows11 (Windows 11 VM)' },
  ])
  const set = (key, val) => onChange({ ...filters, [key]: val })

  useEffect(() => {
    getTargets()
      .then((res) => {
        const targets = res.data?.targets || []
        if (targets.length > 0) {
          setHostOptions([
            { value: '', label: 'All Target Hosts' },
            ...targets.map((t) => ({ value: t.hostname, label: `${t.hostname} (${t.os})` })),
          ])
        }
      })
      .catch(() => {})
  }, [])

  const handleExport = async () => {
    try {
      const res = await exportLogs({ ...filters, format: exportFormat })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `logs-export-${Date.now()}.${exportFormat}`
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (e) {
      console.error('Export failed', e)
    }
  }

  return (
    <div className="bg-[#1a1f2e] border-b border-gray-800 px-4 py-2 flex items-center gap-3 flex-wrap flex-shrink-0">
      <SearchInput placeholder="Search logs / cmdline..." value={filters.search} onChange={v => set('search', v)} />

      <FilterDropdown label="Target Host" value={filters.hostname} onChange={v => set('hostname', v)}
        options={hostOptions} />

      <FilterDropdown label="Label" value={filters.label || ''} onChange={v => set('label', v)}
        options={[
          { value: '', label: 'All Labels' },
          { value: 'attack', label: 'Attack' },
          { value: 'normal', label: 'Normal' },
          { value: 'background', label: 'Background' },
          { value: 'unclassified', label: 'Unclassified' },
        ]} />

      <FilterDropdown label="Severity" value={filters.severity} onChange={v => set('severity', v)}
        options={[
          { value: '', label: 'All Severities' },
          { value: 'debug', label: 'Debug' },
          { value: 'info', label: 'Info' },
          { value: 'warning', label: 'Warning' },
          { value: 'error', label: 'Error' },
          { value: 'critical', label: 'Critical' },
        ]} />

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-gray-500">Technique:</span>
        <input
          value={filters.techniqueId}
          onChange={e => set('techniqueId', e.target.value)}
          placeholder="T1082"
          className="bg-[#111827] border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 w-20 focus:outline-none focus:border-cyan-700"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => onToggleStream(!liveStream)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            liveStream ? 'bg-red-900/50 text-red-400 border border-red-800' : 'bg-gray-800 text-gray-400 hover:text-gray-200'
          }`}
        >
          <Radio size={12} className={liveStream ? 'animate-pulse' : ''} />
          {liveStream ? 'Live' : 'Stream'}
        </button>
        <select
          value={exportFormat}
          onChange={e => setExportFormat(e.target.value)}
          className="bg-[#111827] border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-300"
        >
          <option value="jsonl">JSONL</option>
          <option value="csv">CSV</option>
          <option value="json">JSON</option>
        </select>
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-gray-200 rounded text-xs transition-colors"
        >
          <Download size={12} />
          Export
        </button>
      </div>
    </div>
  )
}
