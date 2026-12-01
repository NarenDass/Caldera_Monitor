import { Wifi, WifiOff } from 'lucide-react'

export default function TopBar({ title, connected }) {
  return (
    <div className="h-12 bg-[#1a1f2e] border-b border-gray-800 flex items-center justify-between px-6 flex-shrink-0">
      <h1 className="text-white font-semibold text-sm">{title}</h1>
      <div className="flex items-center gap-4 text-xs">
        <div className={`flex items-center gap-1.5 ${connected ? 'text-green-400' : 'text-gray-500'}`}>
          {connected ? <Wifi size={12}/> : <WifiOff size={12}/>}
          {connected ? 'Live' : 'Offline'}
        </div>
      </div>
    </div>
  )
}
