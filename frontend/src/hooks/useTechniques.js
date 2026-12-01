import { useState, useEffect, useCallback } from 'react'
import { getTechniques } from '../api/techniques'

export function useTechniques(filters = {}) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getTechniques(filters)
      setData(res.data?.techniques || [])
    } catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }, [JSON.stringify(filters)])

  useEffect(() => { fetch() }, [fetch])
  return { data, loading, error, refetch: fetch }
}
