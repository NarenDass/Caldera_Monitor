export const formatTimestamp = (ts) => {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('en-US', { hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
export const formatSeverity = (s) => s ? s.toUpperCase() : 'INFO'
export const truncate = (str, n=80) => str && str.length > n ? str.slice(0,n)+'…' : str
