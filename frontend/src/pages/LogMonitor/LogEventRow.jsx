import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { formatTimestamp } from '../../utils/formatters'
import { SEVERITY_COLORS } from '../../utils/constants'

const LABEL_BADGES = {
  attack: 'bg-rose-950/80 text-rose-300 border border-rose-800',
  normal: 'bg-emerald-950/80 text-emerald-300 border border-emerald-800',
  background: 'bg-amber-950/70 text-amber-300 border border-amber-800',
  unclassified: 'bg-gray-800 text-gray-400 border border-gray-700',
}

export default function LogEventRow({ event }) {
  const [expanded, setExpanded] = useState(false)
  const severityColor = SEVERITY_COLORS[event.severity] || SEVERITY_COLORS.info
  const labelStyle = LABEL_BADGES[event.label] || LABEL_BADGES.unclassified

  return (
    <>
      <tr
        onClick={() => setExpanded(e => !e)}
        className={`border-b border-gray-800/50 hover:bg-gray-800/30 cursor-pointer text-xs ${
          event.label === 'attack' ? 'bg-rose-950/15' :
          event.severity === 'critical' ? 'bg-red-950/20' :
          event.severity === 'error' ? 'bg-red-900/10' :
          event.severity === 'warning' ? 'bg-amber-900/10' : ''
        }`}
      >
        <td className="px-2 py-1.5 font-mono text-gray-500 whitespace-nowrap">
          {expanded ? <ChevronDown size={10} className="inline mr-1" /> : <ChevronRight size={10} className="inline mr-1" />}
          {formatTimestamp(event.timestamp)}
        </td>
        <td className="px-2 py-1.5 whitespace-nowrap">
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${labelStyle}`}>
            {event.label || 'unclassified'}
          </span>
        </td>
        <td className="px-2 py-1.5 font-mono text-gray-300 whitespace-nowrap">{event.hostname}</td>
        <td className="px-2 py-1.5 text-gray-500 whitespace-nowrap">{event.operating_system}</td>
        <td className="px-2 py-1.5 text-gray-400 whitespace-nowrap">{event.category}</td>
        <td className={`px-2 py-1.5 font-mono font-bold whitespace-nowrap ${severityColor}`}>
          {(event.severity || 'info').toUpperCase()}
        </td>
        <td className="px-2 py-1.5 text-gray-500 whitespace-nowrap">{event.source}</td>
        <td className="px-2 py-1.5 font-mono text-cyan-500 whitespace-nowrap">
          {event.techniqueId}{event.tactic ? ` · ${event.tactic}` : ''}
        </td>
        <td className="px-2 py-1.5 text-gray-300 max-w-xs truncate">{event.commandLine || event.message}</td>
      </tr>
      {expanded && (
        <tr className="bg-[#0f1117] border-b border-gray-800">
          <td colSpan={9} className="px-4 py-3">
            <div className="space-y-2">
              <div className="text-xs text-gray-500 uppercase font-semibold">Full Event Details</div>
              {event.abilityName && (
                <div>
                  <span className="text-xs text-gray-500">Attack Ability: </span>
                  <span className="text-xs text-rose-300 font-medium">{event.abilityName} ({event.tactic} / {event.techniqueId})</span>
                </div>
              )}
              {event.commandLine && (
                <div>
                  <span className="text-xs text-gray-500">Command Line (PID {event.pid ?? '—'} / PPID {event.ppid ?? '—'}): </span>
                  <span className="text-xs font-mono text-cyan-300">{event.commandLine}</span>
                </div>
              )}
              {event.message && (
                <div>
                  <span className="text-xs text-gray-500">Message: </span>
                  <span className="text-xs text-gray-200">{event.message}</span>
                </div>
              )}
              {event.operationId && (
                <div>
                  <span className="text-xs text-gray-500">Operation ID: </span>
                  <span className="text-xs font-mono text-cyan-600">{event.operationId}</span>
                </div>
              )}
              <pre className="text-xs font-mono bg-black/40 rounded p-3 text-gray-400 overflow-x-auto">
                {JSON.stringify(event, null, 2)}
              </pre>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
