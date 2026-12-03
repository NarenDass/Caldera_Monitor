import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { TACTIC_COLORS } from '../../utils/constants'

export default function CoverageStats({ stats }) {
  if (!stats) return null

  const overall = stats.overall || {}
  const pct = overall.total > 0 ? Math.round((overall.successful / overall.total) * 100) : 0

  const tacticData = (stats.byTactic || []).map(t => ({
    name: t.tacticName || t.tacticId,
    id: t.tacticId,
    successful: t.successful || 0,
    total: t.total || 0,
    pct: t.total > 0 ? Math.round((t.successful / t.total) * 100) : 0,
  }))

  const targetData = (stats.byTarget || []).map(t => ({
    hostname: t.hostname,
    pct: t.total > 0 ? Math.round((t.successful / t.total) * 100) : 0,
    successful: t.successful || 0,
    total: t.total || 0,
  }))

  return (
    <div className="bg-[#1a1f2e] border border-gray-800 rounded-lg p-4 space-y-4">
      <div className="flex items-center gap-6 flex-wrap">
        {/* Overall */}
        <div className="flex items-center gap-3">
          <div className="text-4xl font-bold text-cyan-400 font-mono">{pct}%</div>
          <div className="text-xs text-gray-500">
            <div>Overall Coverage</div>
            <div className="font-mono text-gray-400">{overall.successful || 0}/{overall.total || 0} successful</div>
          </div>
        </div>

        {/* Per-target cards */}
        <div className="flex gap-3 flex-wrap">
          {targetData.map(t => (
            <div key={t.hostname} className="bg-[#111827] rounded px-3 py-2 text-center min-w-[90px]">
              <div className="text-lg font-bold text-cyan-400 font-mono">{t.pct}%</div>
              <div className="text-xs text-gray-500 font-mono truncate">{t.hostname.split('-')[0]}</div>
              <div className="text-xs text-gray-600">{t.successful}/{t.total}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tactic bar chart */}
      {tacticData.length > 0 && (
        <div>
          <div className="text-xs text-gray-500 uppercase font-semibold mb-2">Coverage by Tactic</div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={tacticData} layout="vertical" margin={{ left: 120, right: 20, top: 0, bottom: 0 }}>
              <XAxis type="number" domain={[0, 100]} tick={{ fill: '#6b7280', fontSize: 10 }} tickFormatter={v => `${v}%`} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#9ca3af', fontSize: 10 }} width={120} />
              <Tooltip
                formatter={(v, n, p) => [`${p.payload.successful}/${p.payload.total} (${v}%)`, 'Coverage']}
                contentStyle={{ background: '#1a1f2e', border: '1px solid #374151', fontSize: 11 }}
              />
              <Bar dataKey="pct" radius={[0, 2, 2, 0]}>
                {tacticData.map(entry => (
                  <Cell key={entry.id} fill={TACTIC_COLORS[entry.id] || '#6366f1'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
