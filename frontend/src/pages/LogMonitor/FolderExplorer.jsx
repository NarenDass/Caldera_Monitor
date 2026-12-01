import { useState, useEffect } from 'react'
import { Folder, FolderOpen, FileText, ChevronRight, ChevronDown, RefreshCw } from 'lucide-react'
import { getLogFiles } from '../../api/logs'

function TreeNode({ node, onSelect, selectedPath, depth = 0 }) {
  const [open, setOpen] = useState(depth < 2)
  const isDirectory = node.type === 'directory' || (node.children && node.children.length > 0)
  const isSelected = selectedPath === node.path

  const handleToggle = (e) => {
    e.stopPropagation()
    if (isDirectory) {
      setOpen(!open)
    }
    onSelect(node.path, node)
  }

  return (
    <div className="select-none">
      <div
        onClick={handleToggle}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={`flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer text-xs transition-colors ${
          isSelected
            ? 'bg-cyan-900/40 text-cyan-400 font-medium'
            : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
        }`}
      >
        {isDirectory ? (
          <span className="text-gray-500">
            {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </span>
        ) : (
          <span className="w-3" />
        )}

        {isDirectory ? (
          open ? <FolderOpen size={14} className="text-amber-400 flex-shrink-0" /> : <Folder size={14} className="text-amber-400 flex-shrink-0" />
        ) : (
          <FileText size={14} className="text-blue-400 flex-shrink-0" />
        )}

        <span className="truncate">{node.name}</span>
      </div>

      {isDirectory && open && node.children && (
        <div>
          {node.children.map((child, idx) => (
            <TreeNode
              key={child.path || `${child.name}-${idx}`}
              node={child}
              onSelect={onSelect}
              selectedPath={selectedPath}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function FolderExplorer({ onSelect, selected }) {
  const [tree, setTree] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchTree = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getLogFiles()
      setTree(res.data)
    } catch (err) {
      setError(err.message || 'Failed to load folder tree')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTree()
  }, [])

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between flex-shrink-0">
        <div>
          <h2 className="text-xs font-semibold text-gray-300 uppercase tracking-wider">Log Explorer</h2>
          <p className="text-[10px] text-gray-500">OS & Target Hierarchy</p>
        </div>
        <button
          onClick={fetchTree}
          disabled={loading}
          className="p-1 hover:bg-gray-800 text-gray-400 hover:text-gray-200 rounded transition-colors"
          title="Refresh tree"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {loading && <div className="p-4 text-xs text-gray-500 text-center">Loading tree...</div>}
        {error && (
          <div className="p-3 text-xs text-red-400 bg-red-950/20 rounded border border-red-900/50">
            {error}
          </div>
        )}
        {!loading && !error && tree && (
          <TreeNode
            node={tree}
            onSelect={onSelect}
            selectedPath={selected}
            depth={0}
          />
        )}
      </div>
    </div>
  )
}
