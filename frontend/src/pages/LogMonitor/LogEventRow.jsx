import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { formatTimestamp } from '../../utils/formatters'
import { SEVERITY_COLORS } from '../../utils/constants'

export default function LogEventRow({ event }) {
  const [expanded, setExpanded] = useState(false)
  const severityColor = SEVERITY_COLORS[event.severity] || SEVERITY_COLORS.info

  return (
    <>
      <tr
        onClick={() => setExpanded(e => !e)}
        className={`border-b border-gray-800/50 hover:bg-gray-800/30 cursor-pointer text-xs ${
          event.severity === 'critical' ? 'bg-red-950/20' :
          event.severity === 'error' ? 'bg-red-900/10' :
          event.severity === 'warning' ? 'bg-amber-900/10' : ''
        }`}
      >
        <td className="px-2 py-1.5 font-mono text-gray-500 whitespace-nowrap">
          {expanded ? <ChevronDown size={10} className="inline mr-1" /> : <ChevronRight size={10} className="inline mr-1" />}
          {formatTimestamp(event.timestamp)}
        </td>
        <td className="px-2 py-1.5 font-mono text-gray-300 whitespace-nowrap">{event.hostname}</td>
        <td className="px-2 py-1.5 font-mono text-gray-400 whitespace-nowrap">{event.container}</td>
        <td className="px-2 py-1.5 text-gray-500 whitespace-nowrap">{event.operating_system}</td>
        <td className="px-2 py-1.5 text-gray-400 whitespace-nowrap">{event.category}</td>
        <td className={`px-2 py-1.5 font-mono font-bold whitespace-nowrap ${severityColor}`}>
          {(event.severity || 'info').toUpperCase()}
        </td>
        <td className="px-2 py-1.5 text-gray-500 whitespace-nowrap">{event.source}</td>
        <td className="px-2 py-1.5 font-mono text-cyan-600 whitespace-nowrap">{event.techniqueId}</td>
        <td className="px-2 py-1.5 text-gray-300 max-w-xs truncate">{event.message}</td>
      </tr>
      {expanded && (
        <tr className="bg-[#0f1117] border-b border-gray-800">
          <td colSpan={9} className="px-4 py-3">
            <div className="space-y-2">
              <div className="text-xs text-gray-500 uppercase font-semibold">Full Event Details</div>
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
              {event.raw_log_reference && (
                <div>
                  <span className="text-xs text-gray-500">Raw Log: </span>
                  <span className="text-xs font-mono text-gray-400">{event.raw_log_reference}</span>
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
