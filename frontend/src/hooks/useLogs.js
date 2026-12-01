import { useState, useEffect, useCallback } from 'react'
import { getLogEvents } from '../api/logs'

export function useLogs(filters = {}) {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [total, setTotal] = useState(0)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getLogEvents(filters)
      setEvents(res.data?.events || [])
      setTotal(res.data?.total || 0)
    } catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }, [JSON.stringify(filters)])

  useEffect(() => { fetch() }, [fetch])
  return { events, loading, error, total, refetch: fetch }
}
