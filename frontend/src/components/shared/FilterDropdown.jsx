export default function FilterDropdown({ label, value, onChange, options = [] }) {
  return (
    <div className="flex items-center gap-1.5">
      {label && <span className="text-xs text-gray-500">{label}:</span>}
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="bg-[#1a1f2e] border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-cyan-700"
      >
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  )
}
