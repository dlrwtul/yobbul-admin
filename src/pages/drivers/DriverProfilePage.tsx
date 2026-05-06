import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { ArrowLeft, Loader2, Star, Phone, MapPin, Mail, Truck, Pencil, Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { DriversApi, type DocType } from '@/api/drivers.api'
import { DriverStatusDialog } from './components/DriverStatusDialog'
import { usePermissions } from '@/hooks/usePermissions'

// ── Constants ─────────────────────────────────────────────────────────────────

type Tab = 'info' | 'documents' | 'performance' | 'gains'

const TABS: { key: Tab; label: string }[] = [
  { key: 'info',        label: 'Informations' },
  { key: 'documents',   label: 'Documents KYC' },
  { key: 'performance', label: 'Performance' },
  { key: 'gains',       label: 'Gains' },
]

const DOC_LABELS: Record<DocType, string> = {
  cni_front:        'CNI Recto',
  cni_back:         'CNI Verso',
  insurance:        'Assurance',
  criminal_record:  'Casier judiciaire',
}

const DOC_STATUS_STYLES: Record<string, string> = {
  pending:  'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
}
const DOC_STATUS_LABELS: Record<string, string> = {
  pending:  'En attente',
  approved: 'Approuvé',
  rejected: 'Rejeté',
}

const LEVEL_STYLES: Record<string, string> = {
  starter: 'bg-gray-100 text-gray-600',
  silver:  'bg-slate-100 text-slate-700',
  gold:    'bg-amber-100 text-amber-700',
  elite:   'bg-violet-100 text-violet-700',
}

// ── Section title helper ──────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{children}</h3>
}

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4 text-center">
      <p className="text-2xl font-bold font-display text-dark">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  )
}

// ── Lightbox ──────────────────────────────────────────────────────────────────

function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center" onClick={onClose}>
      <button className="absolute top-4 right-4 text-white/80 hover:text-white" onClick={onClose}>
        <X size={24} />
      </button>
      <img
        src={src}
        alt="Document"
        className="max-h-[90vh] max-w-[90vw] rounded object-contain"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function DriverProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { can } = usePermissions()

  const [activeTab,    setActiveTab]    = useState<Tab>('info')
  const [statusAction, setStatusAction] = useState<'activate' | 'suspend' | 'ban' | null>(null)
  const [lightbox,     setLightbox]     = useState<string | null>(null)
  const [editCommission, setEditCommission] = useState(false)
  const [commissionVal,  setCommissionVal]  = useState('')
  const [savingComm,     setSavingComm]     = useState(false)
  const [missionsPage,   setMissionsPage]   = useState(1)

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['driver', id],
    queryFn:  () => DriversApi.getProfile(id!).then((r) => r.data),
    enabled:  !!id,
  })

  const { data: performance, isLoading: perfLoading } = useQuery({
    queryKey: ['driver-performance', id],
    queryFn:  () => DriversApi.getPerformance(id!).then((r) => r.data),
    enabled:  !!id && activeTab === 'performance',
  })

  const { data: missions, isLoading: missionsLoading } = useQuery({
    queryKey: ['driver-missions', id, missionsPage],
    queryFn:  () => DriversApi.getMissions(id!, { page: missionsPage, limit: 20 }).then((r) => r.data),
    enabled:  !!id && activeTab === 'gains',
  })

  async function saveCommission() {
    const rate = parseFloat(commissionVal)
    if (!id || isNaN(rate) || rate < 0 || rate > 100) return
    setSavingComm(true)
    try {
      await DriversApi.setCommission(id, rate)
      qc.invalidateQueries({ queryKey: ['driver', id] })
      toast.success('Commission mise à jour.')
      setEditCommission(false)
    } catch {
      toast.error('Erreur lors de la mise à jour.')
    } finally {
      setSavingComm(false)
    }
  }

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-primary" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="text-center py-20 text-gray-400">
        Livreur introuvable.
      </div>
    )
  }

  // ── Radar data ──────────────────────────────────────────────────────────────
  const radarData = performance
    ? [
        { axis: 'Note',        value: (performance.stats.avgRating / 5) * 100 },
        { axis: 'Complétion',  value: performance.stats.completionRate },
        { axis: 'Acceptation', value: performance.stats.acceptanceRate },
        { axis: 'Ponctualité', value: performance.stats.punctualityScore },
        { axis: 'Vitesse',     value: performance.stats.speedScore },
      ]
    : []

  // ── Action buttons availability ─────────────────────────────────────────────
  const canManage = can('drivers.*')

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <button
        onClick={() => navigate('/drivers')}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-dark transition-colors"
      >
        <ArrowLeft size={15} />
        Retour aux livreurs
      </button>

      {/* Profile header card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            {profile.avatar
              ? <img src={profile.avatar} alt={profile.name} className="w-16 h-16 rounded-full object-cover" />
              : (
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-xl font-bold text-primary">
                  {profile.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                </div>
              )
            }
            <div>
              <h1 className="text-xl font-bold font-display text-dark">{profile.name}</h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <StatusBadge status={profile.status} />
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${LEVEL_STYLES[profile.level]}`}>
                  {profile.level}
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} size={12} className={i <= Math.round(profile.rating) ? 'text-warning fill-warning' : 'text-gray-200 fill-gray-200'} />
                  ))}
                  <span className="text-xs text-gray-500 ml-1">{profile.rating.toFixed(1)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          {canManage && (
            <div className="flex gap-2 flex-wrap">
              {profile.status !== 'active' && (
                <Button size="sm" className="bg-success hover:bg-green-600 text-white gap-1.5" onClick={() => setStatusAction('activate')}>
                  Activer
                </Button>
              )}
              {profile.status === 'active' && (
                <Button size="sm" variant="outline" className="text-warning border-yellow-300 hover:bg-yellow-50 gap-1.5" onClick={() => setStatusAction('suspend')}>
                  Suspendre
                </Button>
              )}
              {profile.status !== 'banned' && (
                <Button size="sm" variant="outline" className="text-error border-red-300 hover:bg-red-50 gap-1.5" onClick={() => setStatusAction('ban')}>
                  Bannir
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              activeTab === key
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-dark'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Tab: Informations ─────────────────────────────────────────────── */}
      {activeTab === 'info' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Personal info */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
            <SectionTitle>Données personnelles</SectionTitle>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 text-gray-700">
                <Phone size={14} className="text-gray-400 flex-shrink-0" />
                <span>{profile.phone}</span>
              </div>
              <div className="flex items-center gap-3 text-gray-700">
                <Mail size={14} className="text-gray-400 flex-shrink-0" />
                <span>{profile.email}</span>
              </div>
              <div className="flex items-start gap-3 text-gray-700">
                <MapPin size={14} className="text-gray-400 flex-shrink-0 mt-0.5" />
                <span>{profile.address}</span>
              </div>
              <div className="flex items-center gap-3 text-gray-700">
                <Truck size={14} className="text-gray-400 flex-shrink-0" />
                <span className="capitalize">{profile.vehicleType} — {profile.vehiclePlate}</span>
              </div>
            </div>
            <div className="pt-2 border-t border-gray-100 text-xs text-gray-400">
              Inscrit le {format(new Date(profile.joinedAt), 'dd MMMM yyyy', { locale: fr })}
            </div>
          </div>

          {/* Commission */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <SectionTitle>Commission</SectionTitle>
            <div className="flex items-center gap-3">
              {editCommission ? (
                <>
                  <input
                    type="number"
                    value={commissionVal}
                    onChange={(e) => setCommissionVal(e.target.value)}
                    min={0}
                    max={100}
                    className="w-24 px-3 py-1.5 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    autoFocus
                  />
                  <span className="text-sm text-gray-500">%</span>
                  <button onClick={saveCommission} disabled={savingComm} className="text-success hover:text-green-600">
                    {savingComm ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  </button>
                  <button onClick={() => setEditCommission(false)} className="text-gray-400 hover:text-dark">
                    <X size={16} />
                  </button>
                </>
              ) : (
                <>
                  <span className="text-3xl font-bold font-display text-dark">{profile.commission}%</span>
                  {canManage && (
                    <button
                      onClick={() => { setCommissionVal(String(profile.commission)); setEditCommission(true) }}
                      className="text-gray-400 hover:text-primary transition-colors"
                      aria-label="Modifier"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                </>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-2">Taux appliqué sur chaque livraison réalisée.</p>
          </div>

          {/* Quick stats */}
          <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Livraisons totales" value={profile.totalDeliveries.toLocaleString('fr-FR')} />
            <StatCard label="Note moyenne" value={`${profile.rating.toFixed(1)} / 5`} />
            <StatCard label="Niveau" value={profile.level.charAt(0).toUpperCase() + profile.level.slice(1)} />
            <StatCard label="Inscription" value={format(new Date(profile.joinedAt), 'MMM yyyy', { locale: fr })} />
          </div>
        </div>
      )}

      {/* ── Tab: Documents ────────────────────────────────────────────────── */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {profile.documents.length === 0 ? (
            <p className="text-sm text-gray-400 col-span-2">Aucun document soumis.</p>
          ) : (
            profile.documents.map((doc) => (
              <div key={doc.type} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                {/* Thumbnail */}
                <button
                  onClick={() => setLightbox(doc.url)}
                  className="w-full h-40 bg-gray-100 overflow-hidden relative group"
                >
                  <img
                    src={doc.url}
                    alt={DOC_LABELS[doc.type]}
                    className="w-full h-full object-cover group-hover:opacity-80 transition-opacity"
                  />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                    <span className="text-white text-xs font-medium bg-black/60 px-2 py-1 rounded">Agrandir</span>
                  </div>
                </button>

                <div className="p-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-dark">{DOC_LABELS[doc.type]}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {format(new Date(doc.uploadedAt), 'dd/MM/yyyy', { locale: fr })}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${DOC_STATUS_STYLES[doc.status]}`}>
                    {DOC_STATUS_LABELS[doc.status]}
                  </span>
                </div>
                {doc.rejectionReason && (
                  <p className="px-3 pb-3 text-xs text-error">{doc.rejectionReason}</p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Tab: Performance ─────────────────────────────────────────────── */}
      {activeTab === 'performance' && (
        perfLoading ? (
          <div className="flex justify-center py-12"><Loader2 size={24} className="animate-spin text-primary" /></div>
        ) : !performance ? null : (
          <div className="space-y-5">
            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Livraisons totales"  value={performance.stats.totalDeliveries.toLocaleString('fr-FR')} />
              <StatCard label="Distance totale"     value={`${performance.stats.totalDistance.toLocaleString('fr-FR')} km`} />
              <StatCard label="Délai moyen"         value={`${performance.stats.avgDeliveryTime} min`} />
              <StatCard label="Taux complétion"     value={`${performance.stats.completionRate}%`} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Radar chart */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <p className="text-sm font-semibold text-dark mb-4">Profil de performance</p>
                <ResponsiveContainer width="100%" height={260}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e5e7eb" />
                    <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: '#6b7280' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      dataKey="value"
                      stroke="#FF6B2B"
                      fill="#FF6B2B"
                      fillOpacity={0.3}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              {/* 90-day delivery history */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <p className="text-sm font-semibold text-dark mb-4">Livraisons sur 90 jours</p>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={performance.deliveryHistory} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10 }}
                      tickFormatter={(d) => d.slice(5)}
                      interval={13}
                    />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip labelFormatter={(d) => format(new Date(d), 'dd MMM', { locale: fr })} />
                    <Line
                      type="monotone"
                      dataKey="deliveries"
                      name="Livraisons"
                      stroke="#FF6B2B"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Score details */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <p className="text-sm font-semibold text-dark mb-4">Scores détaillés</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {[
                  { label: 'Note client',  value: `${performance.stats.avgRating.toFixed(1)} / 5` },
                  { label: 'Complétion',   value: `${performance.stats.completionRate}%` },
                  { label: 'Acceptation',  value: `${performance.stats.acceptanceRate}%` },
                  { label: 'Ponctualité',  value: `${performance.stats.punctualityScore} / 100` },
                  { label: 'Vitesse',      value: `${performance.stats.speedScore} / 100` },
                ].map(({ label, value }) => (
                  <div key={label} className="text-center">
                    <p className="text-lg font-bold font-display text-dark">{value}</p>
                    <p className="text-xs text-gray-500">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {/* ── Tab: Gains ───────────────────────────────────────────────────── */}
      {activeTab === 'gains' && (
        missionsLoading ? (
          <div className="flex justify-center py-12"><Loader2 size={24} className="animate-spin text-primary" /></div>
        ) : !missions ? null : (
          <div className="space-y-4">
            {/* Monthly total */}
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center justify-between">
              <p className="text-sm font-medium text-gray-700">Total du mois en cours</p>
              <p className="text-2xl font-bold font-display text-primary">
                {missions.monthlyTotal.toLocaleString('fr-FR')} FCFA
              </p>
            </div>

            {/* Missions table */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    {['Date', 'Commande', 'Montant', 'Distance', 'Durée'].map((h) => (
                      <th key={h} className="px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {missions.data.map((m) => (
                    <tr key={m.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {format(new Date(m.date), 'dd/MM/yyyy HH:mm', { locale: fr })}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-600">
                        {m.orderId.slice(0, 8)}…
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-dark tabular-nums">
                        {m.amount.toLocaleString('fr-FR')} FCFA
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 tabular-nums">
                        {m.distance} km
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 tabular-nums">
                        {m.duration} min
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {Math.ceil((missions.total) / 20) > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                  <span className="text-xs text-gray-400">
                    {missions.total} missions au total
                  </span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={missionsPage <= 1} onClick={() => setMissionsPage((p) => p - 1)}>
                      ←
                    </Button>
                    <Button variant="outline" size="sm" disabled={missionsPage >= Math.ceil(missions.total / 20)} onClick={() => setMissionsPage((p) => p + 1)}>
                      →
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* Status action dialog */}
      {statusAction && (
        <DriverStatusDialog
          open={!!statusAction}
          onOpenChange={(v) => !v && setStatusAction(null)}
          action={statusAction}
          driverId={profile.id}
          driverName={profile.name}
        />
      )}

      {/* Lightbox */}
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  )
}
