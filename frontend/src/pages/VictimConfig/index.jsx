import { useState, useEffect } from 'react'
import {
  Server,
  Plus,
  RefreshCw,
  Terminal,
  Activity,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  Cpu,
  Monitor,
  Radio,
  FileText,
  AlertCircle,
  ShieldCheck
} from 'lucide-react'
import TopBar from '../../components/layout/TopBar'
import LoadingSpinner from '../../components/shared/LoadingSpinner'
import {
  getTargets,
  createTarget,
  updateTarget,
  deleteTarget,
  testTargetConnection,
  syncTargetLogs,
  getTargetDeployScript,
} from '../../api/targets'

export default function VictimConfig() {
  const [targets, setTargets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [filterOs, setFilterOs] = useState('')
  const [filterType, setFilterType] = useState('')

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingTarget, setEditingTarget] = useState(null)
  const [scriptModalData, setScriptModalData] = useState(null)
  const [diagnosticData, setDiagnosticData] = useState(null)
  const [testingId, setTestingId] = useState(null)
  const [syncingId, setSyncingId] = useState(null)
  const [copiedKey, setCopiedKey] = useState(null)
  const [formSubmitting, setFormSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)

  // Form state - Docker & Attack Group removed; exclusively Windows VM & Ubuntu VM
  const initialForm = {
    name: '',
    hostname: '',
    ip: '127.0.0.1',
    os: 'Ubuntu VM',
    platform: 'linux',
    connectionType: 'ssh',
    sshPort: 22,
    sshUser: 'root',
    logPath: '/var/log/syslog',
    notes: '',
  }
  const [formData, setFormData] = useState(initialForm)

  const fetchTargets = async () => {
    try {
      setLoading(true)
      const res = await getTargets()
      setTargets(res.data?.targets || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTargets()
  }, [])

  const handleTestConnection = async (target) => {
    setTestingId(target._id)
    try {
      const res = await testTargetConnection(target._id)
      setDiagnosticData({ target, ...res.data })
      await fetchTargets()
    } catch (e) {
      alert(`Test failed: ${e.response?.data?.error || e.message}`)
    } finally {
      setTestingId(null)
    }
  }

  const handleSyncLogs = async (target) => {
    setSyncingId(target._id)
    try {
      const res = await syncTargetLogs(target._id)
      alert(res.data?.message || 'Logs synced successfully')
    } catch (e) {
      alert(`Sync failed: ${e.response?.data?.error || e.message}`)
    } finally {
      setSyncingId(null)
    }
  }

  const handleOpenDeployScript = async (target) => {
    try {
      const res = await getTargetDeployScript(target._id)
      setScriptModalData({ target, scripts: res.data?.scripts })
    } catch (e) {
      alert(`Failed to load deploy script: ${e.message}`)
    }
  }

  const handleDelete = async (target) => {
    if (!window.confirm(`Are you sure you want to remove ${target.hostname}?`)) return
    try {
      await deleteTarget(target._id)
      await fetchTargets()
    } catch (e) {
      alert(`Failed to delete: ${e.message}`)
    }
  }

  const handleOpenEdit = (t) => {
    setEditingTarget(t)
    setFormError(null)
    setFormData({
      name: t.name || '',
      hostname: t.hostname,
      ip: t.ip || '127.0.0.1',
      os: t.os || 'Ubuntu VM',
      platform: t.platform || (t.os?.toLowerCase().includes('win') ? 'windows' : 'linux'),
      connectionType: t.connectionType || 'ssh',
      sshPort: t.sshConfig?.port || 22,
      sshUser: t.sshConfig?.username || 'root',
      logPath: t.logConfig?.path || (t.os?.toLowerCase().includes('win') ? 'EventLog:Security' : '/var/log/syslog'),
      notes: t.notes || '',
    })
    setShowAddModal(true)
  }

  const handleFormSubmit = async (e) => {
    e.preventDefault()
    setFormError(null)

    // Validation: Name cannot be empty or 'unknown' / 'unknow'
    const trimmedName = formData.name.trim()
    const trimmedHostname = formData.hostname.trim()

    if (!trimmedName || trimmedName.toLowerCase() === 'unknown' || trimmedName.toLowerCase() === 'unknow') {
      setFormError('Display Name is required and cannot be named as "unknown". Please specify a known host name.')
      return
    }

    if (!trimmedHostname || trimmedHostname.toLowerCase() === 'unknown' || trimmedHostname.toLowerCase() === 'unknow') {
      setFormError('Hostname is required and cannot be named as "unknown". Please specify a known host ID.')
      return
    }

    setFormSubmitting(true)
    try {
      const payload = {
        name: trimmedName,
        hostname: trimmedHostname,
        ip: formData.ip.trim(),
        container: '',
        group: 'default',
        os: formData.os,
        platform: formData.os.toLowerCase().includes('win') ? 'windows' : 'linux',
        connectionType: formData.connectionType,
        sshConfig: {
          port: parseInt(formData.sshPort, 10) || 22,
          username: formData.sshUser,
        },
        logConfig: {
          path: formData.logPath,
        },
        notes: formData.notes,
      }

      if (editingTarget) {
        await updateTarget(editingTarget._id, payload)
      } else {
        await createTarget(payload)
      }

      setShowAddModal(false)
      setEditingTarget(null)
      setFormData(initialForm)
      await fetchTargets()
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message
      setFormError(`Cannot save target: ${errMsg}`)
    } finally {
      setFormSubmitting(false)
    }
  }

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const filteredTargets = targets.filter((t) => {
    const matchSearch =
      t.hostname.toLowerCase().includes(search.toLowerCase()) ||
      (t.name && t.name.toLowerCase().includes(search.toLowerCase())) ||
      (t.ip && t.ip.toLowerCase().includes(search.toLowerCase()))
    const matchOs = !filterOs || t.os === filterOs
    const matchType = !filterType || t.connectionType === filterType
    return matchSearch && matchOs && matchType
  })

  const onlineCount = targets.filter((t) => t.status === 'online').length
  const ubuntuCount = targets.filter((t) => (t.os || '').toLowerCase().includes('ubuntu')).length
  const windowsCount = targets.filter((t) => (t.os || '').toLowerCase().includes('win')).length

  const getStatusBadge = (status) => {
    switch (status) {
      case 'online':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/70 text-emerald-400 border border-emerald-800/60">
            <CheckCircle2 size={12} className="text-emerald-400" /> Online
          </span>
        )
      case 'offline':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-950/70 text-rose-400 border border-rose-800/60">
            <XCircle size={12} className="text-rose-400" /> Offline
          </span>
        )
      case 'degraded':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-950/70 text-amber-400 border border-amber-800/60">
            <AlertTriangle size={12} className="text-amber-400" /> Degraded
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/70 text-emerald-400 border border-emerald-800/60">
            <CheckCircle2 size={12} className="text-emerald-400" /> Verified
          </span>
        )
    }
  }

  const getOsIcon = (os = '') => {
    const l = os.toLowerCase()
    if (l.includes('win')) return <Monitor size={16} className="text-blue-400" />
    return <Terminal size={16} className="text-emerald-400" />
  }

  return (
    <div className="flex flex-col h-full bg-[#0a0d14] text-gray-200">
      <TopBar title="Victim Systems Configuration" connected={true} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Top Summary Cards: Ubuntu VM & Windows VM Targets */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#111827] border border-gray-800 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400 font-medium">Configured Victims</div>
              <div className="text-2xl font-bold text-white mt-1">{targets.length}</div>
            </div>
            <div className="p-3 bg-cyan-950/50 border border-cyan-800/40 rounded-lg text-cyan-400">
              <Server size={22} />
            </div>
          </div>

          <div className="bg-[#111827] border border-gray-800 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400 font-medium">Reachable / Online</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">{onlineCount}</div>
            </div>
            <div className="p-3 bg-emerald-950/50 border border-emerald-800/40 rounded-lg text-emerald-400">
              <CheckCircle2 size={22} />
            </div>
          </div>

          <div className="bg-[#111827] border border-gray-800 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400 font-medium">Ubuntu VMs</div>
              <div className="text-2xl font-bold text-emerald-300 mt-1">{ubuntuCount}</div>
            </div>
            <div className="p-3 bg-emerald-950/50 border border-emerald-800/40 rounded-lg text-emerald-400">
              <Terminal size={22} />
            </div>
          </div>

          <div className="bg-[#111827] border border-gray-800 rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400 font-medium">Windows VMs</div>
              <div className="text-2xl font-bold text-blue-400 mt-1">{windowsCount}</div>
            </div>
            <div className="p-3 bg-blue-950/50 border border-blue-800/40 rounded-lg text-blue-400">
              <Monitor size={22} />
            </div>
          </div>
        </div>

        {/* Filter Bar & Add Button */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111827] border border-gray-800 p-4 rounded-lg">
          <div className="flex items-center gap-3 flex-1 min-w-[280px]">
            <input
              type="text"
              placeholder="Search victims by hostname, IP, name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-[#0f172a] border border-gray-700 text-xs text-gray-200 rounded px-3 py-2 w-full max-w-sm focus:outline-none focus:border-cyan-500"
            />

            <select
              value={filterOs}
              onChange={(e) => setFilterOs(e.target.value)}
              className="bg-[#0f172a] border border-gray-700 text-xs text-gray-200 rounded px-3 py-2 focus:outline-none"
            >
              <option value="">All Operating Systems</option>
              <option value="Ubuntu VM">Ubuntu VM</option>
              <option value="Windows VM">Windows VM</option>
            </select>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-[#0f172a] border border-gray-700 text-xs text-gray-200 rounded px-3 py-2 focus:outline-none"
            >
              <option value="">All Connection Types</option>
              <option value="ssh">Remote SSH (Port 22)</option>
              <option value="syslog_listener">Syslog Forwarder</option>
              <option value="caldera_agent">CALDERA Agent</option>
              <option value="manual">Manual / Passive</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchTargets}
              className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded text-xs font-medium transition-colors"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <button
              onClick={() => {
                setEditingTarget(null)
                setFormData(initialForm)
                setFormError(null)
                setShowAddModal(true)
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold shadow transition-colors"
            >
              <Plus size={14} /> Add Victim Host
            </button>
          </div>
        </div>

        {/* Victim Targets Grid */}
        {loading && targets.length === 0 ? (
          <LoadingSpinner message="Loading victim systems..." />
        ) : filteredTargets.length === 0 ? (
          <div className="bg-[#111827] border border-gray-800 rounded-lg p-12 text-center text-gray-500">
            No victim machines found. Click "+ Add Victim Host" to configure one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
            {filteredTargets.map((target) => (
              <div
                key={target._id}
                className="bg-[#111827] border border-gray-800 hover:border-gray-700 rounded-lg p-5 flex flex-col justify-between transition-all shadow-md space-y-4"
              >
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-gray-800/80 rounded-lg border border-gray-700">
                      {getOsIcon(target.os)}
                    </div>
                    <div>
                      <div className="font-semibold text-white text-sm flex items-center gap-2">
                        {target.name}
                        <span className="font-mono text-xs text-gray-400">({target.hostname})</span>
                      </div>
                      <div className="text-xs text-gray-400 font-mono mt-0.5">
                        {target.ip} · {target.os}
                      </div>
                    </div>
                  </div>
                  <div>{getStatusBadge(target.status)}</div>
                </div>

                {/* Details Pills (Attack Group & Docker Container Removed) */}
                <div className="grid grid-cols-2 gap-2 text-xs bg-[#0b101b] p-3 rounded-md border border-gray-800/80">
                  <div>
                    <span className="text-gray-500">Target OS:</span>{' '}
                    <span className="text-cyan-400 font-medium">{target.os}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Mechanism:</span>{' '}
                    <span className="text-gray-300 font-mono capitalize">{target.connectionType.replace('_', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Log Path:</span>{' '}
                    <span className="text-gray-300 font-mono truncate block" title={target.logConfig?.path}>
                      {target.logConfig?.path || (target.os.includes('Win') ? 'EventLog:Security' : '/var/log/syslog')}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">CALDERA Agent:</span>{' '}
                    <span className="text-gray-300 font-mono">{target.calderaPaw || 'Pending'}</span>
                  </div>
                </div>

                {/* Actions Toolbar */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-800/60">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleTestConnection(target)}
                      disabled={testingId === target._id}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-xs text-gray-200 rounded transition-colors disabled:opacity-50"
                      title="Probe reachability and diagnostic state"
                    >
                      <Activity size={12} className={testingId === target._id ? 'animate-spin text-cyan-400' : 'text-cyan-400'} />
                      {testingId === target._id ? 'Testing...' : 'Test Conn'}
                    </button>

                    <button
                      onClick={() => handleSyncLogs(target)}
                      disabled={syncingId === target._id}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-xs text-gray-200 rounded transition-colors disabled:opacity-50"
                      title="Pull actual syslog from this victim"
                    >
                      <FileText size={12} className={syncingId === target._id ? 'animate-spin text-amber-400' : 'text-amber-400'} />
                      {syncingId === target._id ? 'Syncing...' : 'Sync Logs'}
                    </button>

                    <button
                      onClick={() => handleOpenDeployScript(target)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-cyan-950 hover:bg-cyan-900 border border-cyan-800/60 text-xs text-cyan-300 rounded transition-colors"
                      title="Get copy-paste setup command for this VM"
                    >
                      <Terminal size={12} />
                      Setup Script
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(target)}
                      className="p-1.5 text-gray-400 hover:text-gray-200 hover:bg-gray-800 rounded transition-colors"
                      title="Edit Target"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => handleDelete(target)}
                      className="p-1.5 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors"
                      title="Delete Target"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: Add/Edit Victim Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#111827] border border-gray-800 rounded-xl w-full max-w-xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <div className="font-semibold text-white text-base flex items-center gap-2">
                <Server size={18} className="text-cyan-400" />
                {editingTarget ? 'Edit Victim System' : 'Add New Victim VM'}
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="flex items-start gap-2 p-3 bg-rose-950/70 border border-rose-800 text-rose-300 rounded text-xs">
                <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">
                    Display Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ubuntu Web Server"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-[#0a0d14] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
                  />
                  <p className="text-[10px] text-gray-500 mt-1">Host must be known (cannot be named as 'unknown')</p>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">
                    Hostname <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ubuntuvm or windowsvm"
                    value={formData.hostname}
                    onChange={(e) => setFormData({ ...formData, hostname: e.target.value })}
                    className="w-full bg-[#0a0d14] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
                  />
                  <p className="text-[10px] text-gray-500 mt-1">Unique target identifier</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">IP Address / Host</label>
                  <input
                    type="text"
                    required
                    placeholder="127.0.0.1 or 192.168.1.100"
                    value={formData.ip}
                    onChange={(e) => setFormData({ ...formData, ip: e.target.value })}
                    className="w-full bg-[#0a0d14] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Operating System</label>
                  <select
                    value={formData.os}
                    onChange={(e) => {
                      const os = e.target.value
                      const isWin = os.toLowerCase().includes('win')
                      setFormData({
                        ...formData,
                        os,
                        platform: isWin ? 'windows' : 'linux',
                        logPath: isWin ? 'EventLog:Security' : '/var/log/syslog',
                      })
                    }}
                    className="w-full bg-[#0a0d14] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Ubuntu VM">Ubuntu VM</option>
                    <option value="Windows VM">Windows VM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Connection Mechanism</label>
                <select
                  value={formData.connectionType}
                  onChange={(e) => setFormData({ ...formData, connectionType: e.target.value })}
                  className="w-full bg-[#0a0d14] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="ssh">Remote SSH (Port 22)</option>
                  <option value="syslog_listener">Syslog Forwarder (Victim pushes to port 1514)</option>
                  <option value="caldera_agent">CALDERA Agent</option>
                  <option value="manual">Manual / Passive</option>
                </select>
              </div>

              {/* SSH connection options */}
              {formData.connectionType === 'ssh' && (
                <div className="grid grid-cols-2 gap-4 bg-[#0a0d14] p-3 rounded border border-gray-800">
                  <div>
                    <label className="block text-gray-400 mb-1 font-medium">SSH Port</label>
                    <input
                      type="number"
                      value={formData.sshPort}
                      onChange={(e) => setFormData({ ...formData, sshPort: e.target.value })}
                      className="w-full bg-[#111827] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1 font-medium">SSH Username</label>
                    <input
                      type="text"
                      value={formData.sshUser}
                      onChange={(e) => setFormData({ ...formData, sshUser: e.target.value })}
                      className="w-full bg-[#111827] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Target Syslog / Log File Path</label>
                <input
                  type="text"
                  placeholder={formData.os.includes('Win') ? 'EventLog:Security' : '/var/log/syslog'}
                  value={formData.logPath}
                  onChange={(e) => setFormData({ ...formData, logPath: e.target.value })}
                  className="w-full bg-[#0a0d14] border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex items-center gap-2 p-3 bg-cyan-950/30 border border-cyan-800/40 rounded text-cyan-300 text-[11px]">
                <ShieldCheck size={16} className="flex-shrink-0" />
                <span>Verification check: Victims are verified for reachability upon save so only known and responsive systems are added.</span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={formSubmitting}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="flex items-center gap-2 px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded shadow disabled:opacity-50"
                >
                  {formSubmitting && <RefreshCw size={13} className="animate-spin" />}
                  {formSubmitting ? 'Verifying & Saving...' : (editingTarget ? 'Save Changes' : 'Verify & Add Target')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Setup One-Liner / Deployment Guide Modal */}
      {scriptModalData && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#111827] border border-gray-800 rounded-xl w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <div>
                <div className="font-semibold text-white text-base flex items-center gap-2">
                  <Terminal size={18} className="text-cyan-400" />
                  Deployment &amp; Setup Guide: {scriptModalData.target.hostname} ({scriptModalData.target.os})
                </div>
                <div className="text-xs text-gray-400 mt-0.5">
                  Run the command matching your VM operating system to connect it to the attack simulation.
                </div>
              </div>
              <button
                onClick={() => setScriptModalData(null)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Option 1: Ubuntu VM one-liner */}
              {(!scriptModalData.target.os || scriptModalData.target.os.includes('Ubuntu')) && (
                <div>
                  <div className="flex items-center justify-between text-gray-300 font-medium mb-1">
                    <span>Option 1: Ubuntu VM One-Liner (curl | bash)</span>
                    <button
                      onClick={() => copyToClipboard(scriptModalData.scripts.ubuntuOneLiner, 'ubuntu')}
                      className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                    >
                      {copiedKey === 'ubuntu' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === 'ubuntu' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-[#0a0d14] border border-gray-800 p-3 rounded font-mono text-[11px] text-gray-300 whitespace-pre-wrap break-all select-all">
                    {scriptModalData.scripts.ubuntuOneLiner}
                  </pre>
                </div>
              )}

              {/* Option 2: Windows VM one-liner */}
              {(!scriptModalData.target.os || scriptModalData.target.os.includes('Win')) && (
                <div>
                  <div className="flex items-center justify-between text-gray-300 font-medium mb-1">
                    <span>Option 2: Windows VM PowerShell Setup Command</span>
                    <button
                      onClick={() => copyToClipboard(scriptModalData.scripts.windowsOneLiner, 'windows')}
                      className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                    >
                      {copiedKey === 'windows' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === 'windows' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-[#0a0d14] border border-gray-800 p-3 rounded font-mono text-[11px] text-blue-300 whitespace-pre-wrap break-all select-all">
                    {scriptModalData.scripts.windowsOneLiner}
                  </pre>
                </div>
              )}

              {/* Option 3: Syslog Forwarding Config */}
              <div>
                <div className="flex items-center justify-between text-gray-300 font-medium mb-1">
                  <span>Option 3: Syslog Forwarding (/etc/rsyslog.conf)</span>
                  <button
                    onClick={() => copyToClipboard(scriptModalData.scripts.rsyslogConfig, 'syslog')}
                    className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                  >
                    {copiedKey === 'syslog' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedKey === 'syslog' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="bg-[#0a0d14] border border-gray-800 p-3 rounded font-mono text-[11px] text-amber-300 select-all">
                  {scriptModalData.scripts.rsyslogConfig}
                </pre>
              </div>

              {/* Option 4: Structured Windows 11 Sysmon/EventLog Forwarder */}
              {(!scriptModalData.target.os || scriptModalData.target.os.includes('Win')) && scriptModalData.scripts.windowsLogForwarder && (
                <div>
                  <div className="flex items-center justify-between text-gray-300 font-medium mb-1">
                    <span>Option 4: Windows 11 Structured Log Forwarder (Sysmon + Security + PowerShell → HTTP Ingest)</span>
                    <button
                      onClick={() => copyToClipboard(scriptModalData.scripts.windowsLogForwarder, 'win-fwd')}
                      className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                    >
                      {copiedKey === 'win-fwd' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === 'win-fwd' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-[#0a0d14] border border-gray-800 p-3 rounded font-mono text-[11px] text-emerald-300 whitespace-pre-wrap max-h-48 overflow-y-auto select-all">
                    {scriptModalData.scripts.windowsLogForwarder}
                  </pre>
                </div>
              )}

              {/* Option 5: Structured Ubuntu auditd/syslog Forwarder */}
              {(!scriptModalData.target.os || scriptModalData.target.os.includes('Ubuntu')) && scriptModalData.scripts.ubuntuLogForwarder && (
                <div>
                  <div className="flex items-center justify-between text-gray-300 font-medium mb-1">
                    <span>Option 5: Ubuntu Structured Log Forwarder (audit.log + auth.log + syslog → HTTP Ingest)</span>
                    <button
                      onClick={() => copyToClipboard(scriptModalData.scripts.ubuntuLogForwarder, 'ubu-fwd')}
                      className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                    >
                      {copiedKey === 'ubu-fwd' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === 'ubu-fwd' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-[#0a0d14] border border-gray-800 p-3 rounded font-mono text-[11px] text-emerald-300 whitespace-pre-wrap max-h-48 overflow-y-auto select-all">
                    {scriptModalData.scripts.ubuntuLogForwarder}
                  </pre>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-gray-800 flex justify-end">
              <button
                onClick={() => setScriptModalData(null)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Diagnostics Result Modal */}
      {diagnosticData && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#111827] border border-gray-800 rounded-xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <div className="font-semibold text-white text-base flex items-center gap-2">
                <Activity size={18} className="text-cyan-400" />
                Connection Diagnostics: {diagnosticData.target.hostname}
              </div>
              <button
                onClick={() => setDiagnosticData(null)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 bg-[#0a0d14] rounded border border-gray-800">
                <span className="text-gray-400">Connection Status:</span>
                <div>{getStatusBadge(diagnosticData.status)}</div>
              </div>

              {diagnosticData.latencyMs !== null && (
                <div className="flex items-center justify-between p-3 bg-[#0a0d14] rounded border border-gray-800">
                  <span className="text-gray-400">Response Latency:</span>
                  <span className="text-cyan-400 font-mono font-medium">{diagnosticData.latencyMs} ms</span>
                </div>
              )}

              <div className="bg-[#0a0d14] p-3 rounded border border-gray-800 space-y-1">
                <div className="text-gray-400 font-medium mb-1">Diagnostic Details:</div>
                <pre className="font-mono text-[11px] text-gray-300 whitespace-pre-wrap">
                  {JSON.stringify(diagnosticData.details, null, 2)}
                </pre>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-800 flex justify-end">
              <button
                onClick={() => setDiagnosticData(null)}
                className="px-4 py-2 bg-cyan-700 hover:bg-cyan-600 text-white rounded text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
