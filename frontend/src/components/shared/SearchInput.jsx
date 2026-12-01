import { useState, useEffect } from 'react'
import { Search } from 'lucide-react'

export default function SearchInput({ placeholder = 'Search...', value, onChange }) {
  const [local, setLocal] = useState(value || '')

  useEffect(() => { setLocal(value || '') }, [value])

  useEffect(() => {
    const timer = setTimeout(() => { onChange(local) }, 300)
    return () => clearTimeout(timer)
  }, [local, onChange])

  return (
    <div className="relative">
      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
      <input
        type="text"
        value={local}
        onChange={e => setLocal(e.target.value)}
        placeholder={placeholder}
        className="pl-8 pr-3 py-1.5 bg-[#1a1f2e] border border-gray-700 rounded text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-700 w-56"
      />
    </div>
  )
}
