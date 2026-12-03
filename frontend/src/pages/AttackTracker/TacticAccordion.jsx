import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import TechniqueRow from './TechniqueRow'
import { TACTIC_COLORS } from '../../utils/constants'

export default function TacticAccordion({ tactic, targets, onUpdate }) {
  const [open, setOpen] = useState(false)

  if (!tactic.techniques || tactic.techniques.length === 0) return null

  const successful = tactic.techniques.reduce((acc, tech) => {
    return acc + (tech.targets?.filter(t => t.status === 'successful').length || 0)
  }, 0)
  const total = tactic.techniques.length * targets.length
  const color = TACTIC_COLORS[tactic.id] || '#6366f1'

  return (
    <div className="border-b border-gray-800 last:border-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-800/50 transition-colors text-left"
        style={{ borderLeft: `3px solid ${color}` }}
      >
        {open ? <ChevronDown size={14} className="text-gray-500 flex-shrink-0" /> : <ChevronRight size={14} className="text-gray-500 flex-shrink-0" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-200">{tactic.name}</span>
            <span className="text-xs font-mono text-gray-500">{tactic.id}</span>
            <span className="text-xs text-gray-500">· {tactic.techniques.length} techniques</span>
          </div>
        </div>
        <div className="text-xs text-gray-500 font-mono flex-shrink-0">
          <span className="text-green-400">{successful}</span>/{total} covered
        </div>
      </button>
      {open && (
        <div>
          {tactic.techniques.map(tech => (
            <TechniqueRow key={`${tactic.id}-${tech.techniqueId}`} technique={tech} targets={targets} onUpdate={onUpdate} />
          ))}
        </div>
      )}
    </div>
  )
}
