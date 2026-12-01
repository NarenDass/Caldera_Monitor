import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

export function useSocket() {
  const socketRef = useRef(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    socketRef.current = io('http://localhost:3001', { transports: ['websocket'] })
    socketRef.current.on('connect', () => setConnected(true))
    socketRef.current.on('disconnect', () => setConnected(false))
    return () => { socketRef.current?.disconnect() }
  }, [])

  const subscribe = (room) => socketRef.current?.emit('subscribe-logs', room)
  const on = (event, cb) => { socketRef.current?.on(event, cb); return () => socketRef.current?.off(event, cb) }

  return { connected, subscribe, on, socket: socketRef.current }
}
