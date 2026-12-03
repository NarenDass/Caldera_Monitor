import { useState } from 'react'
import { X } from 'lucide-react'
import StatusBadge from '../../components/shared/StatusBadge'
import { updateTargetStatus } from '../../api/techniques'
import { formatTimestamp } from '../../utils/formatters'

const STATUS_OPTIONS = ['not_started', 'planned', 'running', 'successful', 'failed', 'not_applicable']

export default function TechniqueDetail({ technique, targets, onClose, onUpdate }) {
  const [updating, setUpdating] = useState(null)
  const [error, setError] = useState(null)

  const getTarget = (hostname) => technique.targets?.find(t => t.hostname === hostname) || {}

  const handleStatusChange = async (hostname, newStatus) => {
    setUpdating(hostname)
    setError(null)
    try {
      await updateTargetStatus(technique.techniqueId, hostname, { status: newStatus, tacticId: technique.tacticId })
      onUpdate?.()
    } catch (e) {
      setError(`Failed to update ${hostname}: ${e.message}`)
    } finally {
      setUpdating(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-[480px] bg-[#1a1f2e] border-l border-gray-700 h-full overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between p-4 border-b border-gray-700 sticky top-0 bg-[#1a1f2e] z-10">
          <div>
            <div className="font-mono text-cyan-400 text-sm">{technique.techniqueId}</div>
            <div className="text-white font-semibold text-sm mt-0.5">{technique.name}</div>
            <div className="text-xs text-gray-500 mt-0.5">{technique.tacticName}</div>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 flex-shrink-0 ml-4">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Description */}
          {technique.description && (
            <div>
              <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Description</div>
              <p className="text-xs text-gray-300 leading-relaxed">{technique.description}</p>
            </div>
          )}

          {/* Platforms */}
          {technique.platforms?.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Platforms</div>
              <div className="flex gap-1 flex-wrap">
                {technique.platforms.map(p => (
                  <span key={p} className="text-xs px-2 py-0.5 bg-gray-800 text-gray-300 rounded font-mono">{p}</span>
                ))}
              </div>
            </div>
          )}

          {/* Per-target status */}
          <div>
            <div className="text-xs text-gray-500 uppercase font-semibold mb-2">Target Status</div>
            {error && <div className="text-xs text-red-400 mb-2">{error}</div>}
            <div className="space-y-2">
              {targets.map(t => {
                const tgt = getTarget(t.hostname)
                return (
                  <div key={t.hostname} className="bg-[#111827] rounded p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-mono text-gray-200">{t.hostname}</span>
                        <span className="text-xs text-gray-500 ml-2">({t.container})</span>
                      </div>
                      <StatusBadge status={tgt.status || 'not_started'} />
                    </div>
                    {tgt.timestamp && (
                      <div className="text-xs text-gray-500">
                        Last updated: <span className="font-mono">{formatTimestamp(tgt.timestamp)}</span>
                      </div>
                    )}
                    {tgt.operationId && (
                      <div className="text-xs text-gray-500">
                        Operation: <span className="font-mono text-cyan-600">{tgt.operationId}</span>
                      </div>
                    )}
                    {tgt.evidence && (
                      <div className="text-xs text-gray-400 font-mono bg-black/30 p-2 rounded">{tgt.evidence}</div>
                    )}
                    {/* Manual override */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Override:</span>
                      <select
                        disabled={updating === t.hostname}
                        onChange={e => handleStatusChange(t.hostname, e.target.value)}
                        value={tgt.status || 'not_started'}
                        className="bg-[#1a1f2e] border border-gray-700 rounded px-2 py-0.5 text-xs text-gray-300 focus:outline-none focus:border-cyan-700 disabled:opacity-50"
                      >
                        {STATUS_OPTIONS.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {updating === t.hostname && <span className="text-xs text-gray-500">Saving...</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Sub-techniques */}
          {technique.subTechniques?.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 uppercase font-semibold mb-2">Sub-Techniques ({technique.subTechniques.length})</div>
              <div className="space-y-1">
                {technique.subTechniques.map(sub => (
                  <div key={sub.id} className="bg-[#111827] rounded px-3 py-2">
                    <span className="font-mono text-xs text-cyan-600">{sub.id}</span>
                    <span className="text-xs text-gray-300 ml-2">{sub.name}</span>
                    {sub.description && <p className="text-xs text-gray-500 mt-1">{sub.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
