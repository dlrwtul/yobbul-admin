import { useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAdminStore } from '@/store/auth.store'
import { tokenStore } from '@/lib/tokenStore'

interface LiveOrder {
  id: string
  status: string
  lat: number
  lng: number
}

export function useLiveOrders() {
  const [orders, setOrders] = useState<LiveOrder[]>([])
  const isAuthenticated = useAdminStore((s) => s.isAuthenticated)

  useEffect(() => {
    const token = tokenStore.get()
    if (!isAuthenticated || !token) return
    const socket: Socket = io(
      import.meta.env.VITE_WS_URL ?? 'http://localhost:3003',
      { auth: { token }, transports: ['websocket'] }
    )
    socket.on('orders:update', (data: LiveOrder[]) => setOrders(data))
    socket.on('order:changed', (order: LiveOrder) =>
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? order : o))
      )
    )
    return () => { socket.disconnect() }
  }, [isAuthenticated])

  return orders
}
