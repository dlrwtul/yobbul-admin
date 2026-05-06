import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { io, Socket } from 'socket.io-client'
import { tokenStore } from '@/lib/tokenStore'

// ── Types ─────────────────────────────────────────────────────────────────────

export type DriverStatus  = 'online' | 'busy' | 'offline'
export type VehicleType   = 'moto' | 'car' | 'van'

export interface DriverLocation {
  driverId:  string
  name:      string
  status:    DriverStatus
  vehicle:   VehicleType
  lat:       number
  lng:       number
  orderId?:  string
}

export interface PendingOrder {
  orderId:   string
  lat:       number
  lng:       number
  address:   string
}

// ── Marker icon factory ───────────────────────────────────────────────────────

const STATUS_COLORS: Record<DriverStatus, string> = {
  online:  '#10B981',
  busy:    '#FF6B2B',
  offline: '#94A3B8',
}

const VEHICLE_ICONS: Record<VehicleType, string> = {
  moto: '🏍',
  car:  '🚗',
  van:  '🚐',
}

function makeDriverIcon(status: DriverStatus, vehicle: VehicleType) {
  const color = STATUS_COLORS[status]
  const emoji = VEHICLE_ICONS[vehicle]
  return L.divIcon({
    className: '',
    html: `
      <div style="
        background:${color};
        color:#fff;
        width:32px;height:32px;
        border-radius:50%;
        display:flex;align-items:center;justify-content:center;
        font-size:16px;
        box-shadow:0 2px 6px rgba(0,0,0,.3);
        border:2px solid #fff;
      ">${emoji}</div>`,
    iconSize:   [32, 32],
    iconAnchor: [16, 16],
    popupAnchor:[0, -16],
  })
}

function makePendingIcon() {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:24px;height:24px;">
        <div style="
          position:absolute;inset:0;
          background:#EF4444;
          border-radius:50%;
          animation:pulse-ring 1.4s ease-out infinite;
          opacity:.6;
        "></div>
        <div style="
          position:absolute;inset:4px;
          background:#EF4444;
          border-radius:50%;
          border:2px solid #fff;
        "></div>
      </div>`,
    iconSize:   [24, 24],
    iconAnchor: [12, 12],
    popupAnchor:[0, -12],
  })
}

// ── Filter overlay ────────────────────────────────────────────────────────────

interface FilterState {
  online:  boolean
  busy:    boolean
  offline: boolean
}

function FilterOverlay({
  filters,
  onChange,
}: {
  filters: FilterState
  onChange: (f: FilterState) => void
}) {
  return (
    <div className="absolute top-3 right-3 z-[1000] bg-white rounded-lg shadow-lg p-3 text-xs space-y-1.5">
      <p className="font-semibold text-gray-600 mb-2">Statut livreurs</p>
      {(['online', 'busy', 'offline'] as DriverStatus[]).map((s) => (
        <label key={s} className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={filters[s]}
            onChange={(e) => onChange({ ...filters, [s]: e.target.checked })}
            className="accent-primary"
          />
          <span
            className="w-2.5 h-2.5 rounded-full inline-block"
            style={{ background: STATUS_COLORS[s] }}
          />
          <span className="capitalize text-gray-700">{s}</span>
        </label>
      ))}
    </div>
  )
}

// ── Recenter button ───────────────────────────────────────────────────────────

function RecenterButton() {
  const map = useMap()
  return (
    <button
      className="absolute bottom-6 right-3 z-[1000] bg-white rounded-lg shadow-lg px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
      onClick={() => map.setView([14.7167, -17.4677], 12)}
    >
      Recentrer
    </button>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

const TRACKING_URL =
  import.meta.env.VITE_TRACKING_WS_URL ?? 'http://localhost:3003'

export function OpsMap() {
  const [drivers, setDrivers]           = useState<Map<string, DriverLocation>>(new Map())
  const [pendingOrders, setPendingOrders] = useState<Map<string, PendingOrder>>(new Map())
  const [filters, setFilters]           = useState<FilterState>({ online: true, busy: true, offline: false })
  const socketRef = useRef<Socket | null>(null)

  // ── WebSocket ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const socket = io(TRACKING_URL, {
      auth:            { token: tokenStore.get() },
      transports:      ['websocket'],
      reconnectionDelay: 3000,
    })
    socketRef.current = socket

    socket.on('driver:location', (payload: DriverLocation) => {
      setDrivers((prev) => {
        const next = new Map(prev)
        next.set(payload.driverId, payload)
        return next
      })
    })

    socket.on('driver:offline', ({ driverId }: { driverId: string }) => {
      setDrivers((prev) => {
        const next = new Map(prev)
        const d = next.get(driverId)
        if (d) next.set(driverId, { ...d, status: 'offline' })
        return next
      })
    })

    socket.on('order:pending', (payload: PendingOrder) => {
      setPendingOrders((prev) => {
        const next = new Map(prev)
        next.set(payload.orderId, payload)
        return next
      })
    })

    socket.on('order:assigned', ({ orderId }: { orderId: string }) => {
      setPendingOrders((prev) => {
        const next = new Map(prev)
        next.delete(orderId)
        return next
      })
    })

    return () => { socket.disconnect() }
  }, [])

  // ── Filtered drivers ──────────────────────────────────────────────────────

  const visibleDrivers = Array.from(drivers.values()).filter(
    (d) => filters[d.status],
  )
  const visibleOrders = Array.from(pendingOrders.values())

  return (
    <div className="relative h-[480px] rounded-lg overflow-hidden border border-gray-200">
      {/* Pulse animation keyframes injected once */}
      <style>{`
        @keyframes pulse-ring {
          0%   { transform: scale(1);   opacity: .6; }
          100% { transform: scale(2.2); opacity: 0;  }
        }
      `}</style>

      <MapContainer
        center={[14.7167, -17.4677]}
        zoom={12}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Driver markers */}
        {visibleDrivers.map((d) => (
          <Marker
            key={d.driverId}
            position={[d.lat, d.lng]}
            icon={makeDriverIcon(d.status, d.vehicle)}
          >
            <Popup>
              <div className="text-sm space-y-1 min-w-[160px]">
                <p className="font-semibold text-dark">{d.name}</p>
                <p className="text-gray-500 capitalize">
                  {VEHICLE_ICONS[d.vehicle]} {d.vehicle} &middot;{' '}
                  <span style={{ color: STATUS_COLORS[d.status] }}>{d.status}</span>
                </p>
                {d.orderId && (
                  <p className="text-xs text-gray-400">
                    Commande #{d.orderId.slice(-6)}
                  </p>
                )}
                <div className="pt-1 flex gap-2">
                  {d.status === 'online' && (
                    <button className="flex-1 text-xs bg-primary text-white rounded px-2 py-1 hover:bg-primary-light">
                      Assigner
                    </button>
                  )}
                  <button className="flex-1 text-xs border border-gray-200 rounded px-2 py-1 hover:bg-gray-50 text-gray-700">
                    Profil
                  </button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Pending order markers */}
        {visibleOrders.map((o) => (
          <Marker
            key={o.orderId}
            position={[o.lat, o.lng]}
            icon={makePendingIcon()}
          >
            <Popup>
              <div className="text-sm space-y-1 min-w-[160px]">
                <p className="font-semibold text-error">Commande en attente</p>
                <p className="text-xs text-gray-500">{o.address}</p>
                <p className="text-xs text-gray-400">#{o.orderId.slice(-6)}</p>
                <button className="w-full text-xs bg-error text-white rounded px-2 py-1 hover:bg-red-600 mt-1">
                  Assigner un livreur
                </button>
              </div>
            </Popup>
          </Marker>
        ))}

        <RecenterButton />
      </MapContainer>

      {/* Filter overlay — outside MapContainer so Tailwind classes work */}
      <FilterOverlay filters={filters} onChange={setFilters} />

      {/* Live stats bar */}
      <div className="absolute bottom-0 left-0 right-0 z-[1000] bg-dark/80 backdrop-blur-sm text-white text-xs px-4 py-1.5 flex gap-6">
        <span>
          <span className="font-semibold text-success">{visibleDrivers.filter(d => d.status === 'online').length}</span>
          {' '}en ligne
        </span>
        <span>
          <span className="font-semibold text-primary">{visibleDrivers.filter(d => d.status === 'busy').length}</span>
          {' '}en livraison
        </span>
        <span>
          <span className="font-semibold text-error">{visibleOrders.length}</span>
          {' '}en attente d'assignation
        </span>
      </div>
    </div>
  )
}
