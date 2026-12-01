import { useState } from 'react'
import TopBar from '../../components/layout/TopBar'
import FolderExplorer from './FolderExplorer'
import LogViewer from './LogViewer'
import LogFilters from './LogFilters'
import { useSocket } from '../../hooks/useSocket'

export default function LogMonitor() {
  const [selectedPath, setSelectedPath] = useState(null)
  const [filters, setFilters] = useState({
    hostname: '',
    container: '',
    severity: '',
    label: '',
    techniqueId: '',
    operationId: '',
    search: '',
  })
  const [liveStream, setLiveStream] = useState(false)
  const { connected } = useSocket()

  const handleSelectPath = (path, _node) => {
    setSelectedPath(path)
    if (!path) return
    const p = path.replace(/\\/g, '/')
    const techMatch = p.match(/T\d{4}(\.\d{3})?/i)
    const techId = techMatch ? techMatch[0].toUpperCase() : ''

    if (p.toLowerCase().includes('ubuntu')) {
      setFilters(f => ({ ...f, container: '', hostname: 'ubuntu', techniqueId: techId || f.techniqueId }))
    } else if (p.toLowerCase().includes('windows') || p.toLowerCase().includes('win11')) {
      setFilters(f => ({ ...f, container: '', hostname: 'Windows11', techniqueId: techId || f.techniqueId }))
    } else if (p.includes('attack-evidence')) {
      setFilters(f => ({ ...f, container: '', hostname: '', techniqueId: techId || f.techniqueId }))
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#0f1117]">
      <TopBar title="Centralized Log Monitoring" connected={connected} />
      <div className="flex flex-1 overflow-hidden">
        {/* Left folder explorer */}
        <div className="w-64 bg-[#111827] border-r border-gray-800 overflow-y-auto flex-shrink-0">
          <FolderExplorer onSelect={handleSelectPath} selected={selectedPath} />
        </div>
        {/* Main log area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <LogFilters
            filters={filters}
            onChange={setFilters}
            liveStream={liveStream}
            onToggleStream={setLiveStream}
          />
          <LogViewer
            selectedPath={selectedPath}
            filters={filters}
            liveStream={liveStream}
          />
        </div>
      </div>
    </div>
  )
}
