import { useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAdminStore } from '@/store/auth.store'
import { tokenStore } from '@/lib/tokenStore'

export interface DriverPosition {
  driverId: string
  name: string
  lat: number
  lng: number
  status: 'free' | 'on_mission' | 'offline'
  vehicleType: string
  heading: number
}

export function useDriverPositions() {
  const [positions, setPositions] = useState<DriverPosition[]>([])
  const isAuthenticated = useAdminStore((s) => s.isAuthenticated)

  useEffect(() => {
    const token = tokenStore.get()
    if (!isAuthenticated || !token) return
    const socket: Socket = io(
      import.meta.env.VITE_WS_URL ?? 'http://localhost:3003',
      { auth: { token }, transports: ['websocket'] }
    )
    socket.on('drivers:positions', (data: DriverPosition[]) => setPositions(data))
    socket.on('driver:moved', (pos: DriverPosition) =>
      setPositions((prev) => {
        const idx = prev.findIndex((d) => d.driverId === pos.driverId)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = pos
          return next
        }
        return [...prev, pos]
      })
    )
    return () => { socket.disconnect() }
  }, [isAuthenticated])

  return positions
}
