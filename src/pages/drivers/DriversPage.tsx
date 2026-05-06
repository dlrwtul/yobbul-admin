import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Star, ChevronRight } from 'lucide-react'
import { DriversApi, type DriverStatus, type DriverLevel, type VehicleType, type Driver } from '@/api/drivers.api'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'

// ── Level badge ───────────────────────────────────────────────────────────────

const LEVEL_STYLES: Record<DriverLevel, string> = {
  starter: 'bg-gray-100 text-gray-600',
  silver:  'bg-slate-100 text-slate-700',
  gold:    'bg-amber-100 text-amber-700',
  elite:   'bg-violet-100 text-violet-700',
}

const LEVEL_LABELS: Record<DriverLevel, string> = {
  starter: 'Starter',
  silver:  'Silver',
  gold:    'Gold',
  elite:   'Elite',
}

function LevelBadge({ level }: { level: DriverLevel }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${LEVEL_STYLES[level]}`}>
      {LEVEL_LABELS[level]}
    </span>
  )
}

// ── Star rating ───────────────────────────────────────────────────────────────

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={12}
          className={i <= Math.round(value) ? 'text-warning fill-warning' : 'text-gray-200 fill-gray-200'}
        />
      ))}
      <span className="text-xs text-gray-500 ml-1">{value.toFixed(1)}</span>
    </div>
  )
}

// ── Avatar ────────────────────────────────────────────────────────────────────

function DriverAvatar({ name, avatar }: { name: string; avatar?: string }) {
  const initials = name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
  return avatar
    ? <img src={avatar} alt={name} className="w-8 h-8 rounded-full object-cover" />
    : (
      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
        {initials}
      </div>
    )
}

// ── Table row ─────────────────────────────────────────────────────────────────

function DriverRow({ driver, onClick }: { driver: Driver; onClick: () => void }) {
  return (
    <tr
      onClick={onClick}
      className="border-b border-gray-100 hover:bg-orange-50/40 cursor-pointer transition-colors"
    >
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <DriverAvatar name={driver.name} avatar={driver.avatar} />
          <div>
            <p className="text-sm font-semibold text-dark">{driver.name}</p>
            <p className="text-xs text-gray-400">{driver.createdAt.slice(0, 10)}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-gray-700">{driver.phone}</td>
      <td className="px-4 py-3"><StatusBadge status={driver.status} /></td>
      <td className="px-4 py-3"><StarRating value={driver.rating} /></td>
      <td className="px-4 py-3">
        <span className="text-sm font-medium tabular-nums">{driver.totalDeliveries.toLocaleString('fr-FR')}</span>
      </td>
      <td className="px-4 py-3"><LevelBadge level={driver.level} /></td>
      <td className="px-4 py-3 text-sm text-gray-600 capitalize">{driver.vehicleType}</td>
      <td className="px-4 py-3">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); onClick() }}>
          <ChevronRight size={14} />
        </Button>
      </td>
    </tr>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function DriversPage() {
  const navigate = useNavigate()

  const [status,      setStatus]      = useState<DriverStatus | ''>('')
  const [level,       setLevel]       = useState<DriverLevel | ''>('')
  const [vehicleType, setVehicleType] = useState<VehicleType | ''>('')
  const [minRating,   setMinRating]   = useState('')
  const [page,        setPage]        = useState(1)

  const filters = {
    ...(status      && { status      }),
    ...(level       && { level       }),
    ...(vehicleType && { vehicleType }),
    ...(minRating   && { minRating: Number(minRating) }),
    page,
    limit: 50,
  }

  const { data, isLoading } = useQuery({
    queryKey: ['drivers', filters],
    queryFn:  () => DriversApi.list(filters).then((r) => r.data),
  })

  const drivers  = data?.data  ?? []
  const total    = data?.total ?? 0
  const pageCount = Math.ceil(total / 50)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-dark">Livreurs</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isLoading ? 'Chargement…' : `${total.toLocaleString('fr-FR')} livreur${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/drivers/kyc')}>
          File KYC
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value as DriverStatus | ''); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Tous les statuts</option>
          <option value="active">Actif</option>
          <option value="suspended">Suspendu</option>
          <option value="banned">Banni</option>
        </select>

        <select
          value={level}
          onChange={(e) => { setLevel(e.target.value as DriverLevel | ''); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Tous les niveaux</option>
          <option value="starter">Starter</option>
          <option value="silver">Silver</option>
          <option value="gold">Gold</option>
          <option value="elite">Elite</option>
        </select>

        <select
          value={vehicleType}
          onChange={(e) => { setVehicleType(e.target.value as VehicleType | ''); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Tous les véhicules</option>
          <option value="moto">Moto</option>
          <option value="car">Voiture</option>
          <option value="van">Camionnette</option>
        </select>

        <div className="flex items-center gap-1.5">
          <Star size={13} className="text-warning" />
          <select
            value={minRating}
            onChange={(e) => { setMinRating(e.target.value); setPage(1) }}
            className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Note min</option>
            <option value="3">≥ 3</option>
            <option value="4">≥ 4</option>
            <option value="4.5">≥ 4.5</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              {['Livreur', 'Téléphone', 'Statut', 'Note', 'Livraisons', 'Niveau', 'Véhicule', ''].map((h) => (
                <th key={h} className="px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="border-b border-gray-100">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 bg-gray-100 rounded animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))
            ) : drivers.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
                  Aucun livreur trouvé
                </td>
              </tr>
            ) : (
              drivers.map((d) => (
                <DriverRow
                  key={d.id}
                  driver={d}
                  onClick={() => navigate(`/drivers/${d.id}`)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">Page {page} sur {pageCount}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Précédente
            </Button>
            <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>
              Suivante
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
