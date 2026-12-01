import { STATUS_COLORS, STATUS_LABELS } from '../../utils/constants'

export default function StatusBadge({ status, size = 'sm' }) {
  const color = STATUS_COLORS[status] || STATUS_COLORS.not_started
  const label = STATUS_LABELS[status] || status
  const padding = size === 'xs' ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-xs'
  return (
    <span className={`inline-flex items-center rounded font-mono ${padding} ${color}`}>{label}</span>
  )
}
