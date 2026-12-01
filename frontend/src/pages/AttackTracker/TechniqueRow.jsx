import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import StatusBadge from '../../components/shared/StatusBadge'
import TechniqueDetail from './TechniqueDetail'

const PLATFORM_COLORS = {
  Linux: 'bg-orange-900/50 text-orange-300',
  Windows: 'bg-blue-900/50 text-blue-300',
  macOS: 'bg-purple-900/50 text-purple-300',
  Containers: 'bg-teal-900/50 text-teal-300',
  IoT: 'bg-green-900/50 text-green-300',
}

export default function TechniqueRow({ technique, targets, onUpdate }) {
  const [expanded, setExpanded] = useState(false)
  const [showDetail, setShowDetail] = useState(false)

  const getTargetStatus = (hostname) => {
    return technique.targets?.find(t => t.hostname === hostname)?.status || 'not_started'
  }

  const hasSubTechniques = technique.subTechniques && technique.subTechniques.length > 0

  return (
    <>
      <div className="grid grid-cols-[1fr_auto] border-t border-gray-800/50 hover:bg-gray-800/20 group">
        <div className="px-4 py-2 flex items-center gap-2 min-w-0">
          {hasSubTechniques && (
            <button onClick={() => setExpanded(e => !e)} className="text-gray-600 hover:text-gray-400 flex-shrink-0">
              {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
          )}
          {!hasSubTechniques && <div className="w-3 flex-shrink-0" />}
          <button
            onClick={() => setShowDetail(true)}
            className="text-left min-w-0"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-cyan-400 flex-shrink-0">{technique.techniqueId}</span>
              <span className="text-xs text-gray-200 hover:text-white truncate">{technique.name}</span>
            </div>
            {technique.platforms && technique.platforms.length > 0 && (
              <div className="flex gap-1 mt-0.5 flex-wrap">
                {technique.platforms.slice(0, 4).map(p => (
                  <span key={p} className={`text-xs px-1 rounded font-mono ${PLATFORM_COLORS[p] || 'bg-gray-800 text-gray-400'}`}>{p}</span>
                ))}
              </div>
            )}
          </button>
        </div>
        <div className="flex border-l border-gray-800">
          {targets.map(t => {
            const status = getTargetStatus(t.hostname)
            return (
              <div key={t.hostname} className="w-28 px-2 py-2 flex items-center justify-center border-l border-gray-800">
                <StatusBadge status={status} size="xs" />
              </div>
            )
          })}
        </div>
      </div>

      {expanded && hasSubTechniques && (
        <div className="bg-gray-900/30">
          {technique.subTechniques.map(sub => (
            <div key={sub.id} className="grid grid-cols-[1fr_auto] border-t border-gray-800/30 pl-8">
              <div className="px-4 py-1.5">
                <span className="font-mono text-xs text-cyan-600">{sub.id}</span>
                <span className="text-xs text-gray-400 ml-2">{sub.name}</span>
              </div>
              <div className="flex border-l border-gray-800">
                {targets.map(t => (
                  <div key={t.hostname} className="w-28 border-l border-gray-800" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showDetail && (
        <TechniqueDetail technique={technique} targets={targets} onClose={() => setShowDetail(false)} onUpdate={onUpdate} />
      )}
    </>
  )
}
