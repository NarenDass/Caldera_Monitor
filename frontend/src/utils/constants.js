export const STATUS_COLORS = {
  not_started: 'bg-gray-700 text-gray-300',
  planned: 'bg-blue-900 text-blue-300',
  running: 'bg-amber-900 text-amber-300',
  successful: 'bg-green-900 text-green-300',
  failed: 'bg-red-900 text-red-300',
  not_applicable: 'bg-slate-800 text-slate-400',
}
export const STATUS_LABELS = {
  not_started: 'Not Started',
  planned: 'Planned',
  running: 'Running',
  successful: 'Successful',
  failed: 'Failed',
  not_applicable: 'N/A',
}
export const SEVERITY_COLORS = {
  debug: 'text-gray-400',
  info: 'text-blue-300',
  warning: 'text-amber-300',
  error: 'text-red-400',
  critical: 'text-red-600 font-bold',
}
export const TARGETS = [
  { hostname: 'ubuntu', name: 'Ubuntu VM', ip: '192.168.100.4', container: '', os: 'Ubuntu VM', platform: 'linux', calderaPaw: 'aqvsgs' },
  { hostname: 'Windows11', name: 'Windows 11 VM', ip: '192.168.100.3', container: '', os: 'Windows VM', platform: 'windows', calderaPaw: 'fiiiyq' },
]
export const TACTIC_COLORS = {
  'TA0043': '#6366f1', 'TA0042': '#8b5cf6', 'TA0001': '#ec4899',
  'TA0002': '#f97316', 'TA0003': '#eab308', 'TA0004': '#84cc16',
  'TA0005': '#14b8a6', 'TA0006': '#06b6d4', 'TA0007': '#3b82f6',
  'TA0008': '#a855f7', 'TA0009': '#f43f5e', 'TA0011': '#10b981',
  'TA0010': '#f59e0b', 'TA0040': '#ef4444', 'TA0043r': '#6366f1'
}
