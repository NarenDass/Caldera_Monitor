import { NavLink } from 'react-router-dom'
import { Shield, FileText, Server, Database } from 'lucide-react'

export default function Sidebar() {
  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-cyan-900/50 text-cyan-400 border border-cyan-800' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
    }`

  return (
    <aside className="w-56 bg-[#0f172a] border-r border-gray-800 flex flex-col flex-shrink-0 h-screen sticky top-0">
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <Shield className="text-cyan-400" size={20} />
          <span className="text-white font-semibold text-sm">ATT&amp;CK Platform</span>
        </div>
        <p className="text-xs text-gray-500 mt-1">Emulation &amp; Dataset Lab</p>
      </div>
      <nav className="p-3 flex flex-col gap-1 flex-1">
        <NavLink to="/tracker" className={linkClass}>
          <Shield size={16} />
          ATT&amp;CK Tracker
        </NavLink>
        <NavLink to="/logs" className={linkClass}>
          <FileText size={16} />
          Log Monitor
        </NavLink>
        <NavLink to="/dataset" className={linkClass}>
          <Database size={16} />
          Dataset &amp; Attack Map
        </NavLink>
        <NavLink to="/targets" className={linkClass}>
          <Server size={16} />
          Victim Config
        </NavLink>
      </nav>
      <div className="p-4 border-t border-gray-800 text-xs text-gray-600">
        Research Lab v1.1
      </div>
    </aside>
  )
}
