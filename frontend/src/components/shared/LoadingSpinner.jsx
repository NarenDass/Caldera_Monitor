export default function LoadingSpinner({ size = 'md', message = '' }) {
  const dim = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-10 w-10' : 'h-6 w-6'
  return (
    <div className="flex items-center justify-center gap-3 py-8 text-gray-400">
      <svg className={`animate-spin ${dim}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
      </svg>
      {message && <span className="text-sm">{message}</span>}
    </div>
  )
}
