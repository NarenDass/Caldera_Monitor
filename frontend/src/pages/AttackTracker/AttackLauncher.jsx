import { useState, useEffect } from 'react'
import { getAdversaries } from '../../api/agents'
import { createOperation } from '../../api/operations'
import { AlertCircle, CheckCircle, Loader } from 'lucide-react'

const TARGET_GROUPS = [
  { value: 'ubuntu', label: 'Ubuntu VM (ubuntu - 192.168.100.4)', hostname: 'ubuntu' },
  { value: 'windows', label: 'Windows 11 VM (Windows11 - 192.168.100.3)', hostname: 'Windows11' },
]

export default function AttackLauncher({ agents = [], onComplete }) {
  const [adversaries, setAdversaries] = useState([])
  const [selectedGroups, setSelectedGroups] = useState([])
  const [selectedAdversary, setSelectedAdversary] = useState('')
  const [opName, setOpName] = useState('')
  const [status, setStatus] = useState(null) // null | 'loading' | { ok, message }
  const [error, setError] = useState(null)

  useEffect(() => {
    getAdversaries().then(r => setAdversaries(r.data?.adversaries || [])).catch(() => {})
  }, [])

  const toggleGroup = (g) => {
    setSelectedGroups(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g])
  }

  const launch = async () => {
    if (!opName.trim()) { setError('Operation name required'); return }
    if (!selectedAdversary) { setError('Select an adversary'); return }
    if (selectedGroups.length === 0) { setError('Select at least one target group'); return }
    setError(null)
    setStatus('loading')
    try {
      const res = await createOperation({
        name: opName.trim(),
        adversaryId: selectedAdversary,
        groups: selectedGroups,
      })
      const opId = res.data?.operations?.[0]?.operationId || res.data?.operationId || ''
      setStatus({ ok: true, message: `${res.data?.message || 'Operation created'}${opId ? ` (ID: ${opId})` : ''}` })
      onComplete?.()
    } catch (e) {
      setStatus({ ok: false, message: e.response?.data?.error || e.message || 'Launch failed' })
    }
  }

  return (
    <div className="bg-[#1a1f2e] border border-gray-700 rounded-lg p-4 space-y-4">
      <h3 className="text-sm font-semibold text-gray-200">Launch Attack Operation</h3>

      {/* Connected Agents */}
      <div>
        <div className="text-xs text-gray-500 uppercase font-semibold mb-2">Connected Agents</div>
        {agents.length === 0 ? (
          <div className="text-xs text-gray-500 italic">No agents connected (CALDERA may be offline)</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-gray-500 border-b border-gray-700">
                <th className="text-left pb-1">Hostname</th>
                <th className="text-left pb-1">PAW</th>
                <th className="text-left pb-1">Group</th>
                <th className="text-left pb-1">Platform</th>
                <th className="text-left pb-1">Trust</th>
              </tr>
            </thead>
            <tbody>
              {agents.map(a => (
                <tr key={a.paw} className="border-b border-gray-800 text-gray-300">
                  <td className="py-1 font-mono">{a.host || a.hostname}</td>
                  <td className="py-1 font-mono text-cyan-500">{a.paw}</td>
                  <td className="py-1">{a.group}</td>
                  <td className="py-1">{a.platform}</td>
                  <td className="py-1">{a.trusted ? '✓' : '✗'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Op Name */}
      <div>
        <label className="text-xs text-gray-500 uppercase font-semibold block mb-1">Operation Name</label>
        <input
          value={opName}
          onChange={e => setOpName(e.target.value)}
          placeholder="e.g. Red Team Run 1"
          className="w-full bg-[#111827] border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-cyan-700"
        />
      </div>

      {/* Target Groups */}
      <div>
        <div className="text-xs text-gray-500 uppercase font-semibold mb-2">Target Groups</div>
        <div className="flex gap-3 flex-wrap">
          {TARGET_GROUPS.map(g => (
            <label key={g.value} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedGroups.includes(g.value)}
                onChange={() => toggleGroup(g.value)}
                className="accent-cyan-500"
              />
              <span className="text-xs text-gray-300">{g.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Adversary */}
      <div>
        <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Adversary</div>
        {adversaries.length === 0 ? (
          <div className="text-xs text-gray-500 italic">No adversaries available (CALDERA may be offline)</div>
        ) : (
          <select
            value={selectedAdversary}
            onChange={e => setSelectedAdversary(e.target.value)}
            className="bg-[#111827] border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-cyan-700"
          >
            <option value="">Select adversary...</option>
            {adversaries.map(a => (
              <option key={a.adversary_id || a.id} value={a.adversary_id || a.id}>{a.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 text-xs text-red-400">
          <AlertCircle size={12} /> {error}
        </div>
      )}

      {/* Result */}
      {status && status !== 'loading' && (
        <div className={`flex items-center gap-2 text-xs ${status.ok ? 'text-green-400' : 'text-red-400'}`}>
          {status.ok ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
          {status.message}
        </div>
      )}

      <button
        onClick={launch}
        disabled={status === 'loading'}
        className="px-4 py-2 bg-cyan-700 hover:bg-cyan-600 disabled:opacity-50 text-white rounded text-xs font-medium transition-colors flex items-center gap-2"
      >
        {status === 'loading' && <Loader size={12} className="animate-spin" />}
        Launch Operation
      </button>
    </div>
  )
}
