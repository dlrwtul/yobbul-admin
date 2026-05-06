import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  X, Loader2, Clock, Search, UserCheck, Package, PackageCheck,
  Truck, CheckCircle, XCircle, AlertCircle, RotateCcw, Phone,
  MapPin, ArrowRight, Banknote, StickyNote, RefreshCw,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { RefundDialog } from './RefundDialog'
import { OrdersApi, type OrderDetail, type OrderStatus } from '@/api/orders.api'
import { DriversApi } from '@/api/drivers.api'
import { usePermissions } from '@/hooks/usePermissions'

// ── Timeline icon map ─────────────────────────────────────────────────────────

const TIMELINE_ICONS: Record<string, React.ElementType> = {
  pending:    Clock,
  searching:  Search,
  assigned:   UserCheck,
  collecting: Package,
  collected:  PackageCheck,
  delivering: Truck,
  delivered:  CheckCircle,
  cancelled:  XCircle,
  failed:     AlertCircle,
}

const TIMELINE_COLORS: Record<string, string> = {
  pending:    'bg-gray-400',
  searching:  'bg-blue-400',
  assigned:   'bg-indigo-500',
  collecting: 'bg-yellow-500',
  collected:  'bg-amber-500',
  delivering: 'bg-orange-500',
  delivered:  'bg-success',
  cancelled:  'bg-error',
  failed:     'bg-gray-500',
}

// ── Action availability ───────────────────────────────────────────────────────

const REASSIGNABLE = ['assigned', 'collecting', 'collected', 'delivering']
const CANCELLABLE  = ['pending', 'searching', 'assigned', 'collecting']
const FORCEABLE    = ['pending', 'searching', 'assigned', 'collecting', 'collected', 'delivering']
const REFUNDABLE   = ['delivered', 'cancelled', 'failed']

const ALL_STATUSES: OrderStatus[] = [
  'pending', 'searching', 'assigned', 'collecting',
  'collected', 'delivering', 'delivered', 'cancelled', 'failed',
]

// ── Photo lightbox ────────────────────────────────────────────────────────────

function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center"
      onClick={onClose}
    >
      <button
        className="absolute top-4 right-4 text-white/80 hover:text-white"
        onClick={onClose}
        aria-label="Fermer"
      >
        <X size={24} />
      </button>
      <img
        src={src}
        alt="Photo plein écran"
        className="max-h-[90vh] max-w-[90vw] rounded-lg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
}

// ── Avatar initials ───────────────────────────────────────────────────────────

function Avatar({ name, avatar }: { name: string; avatar?: string }) {
  const initials = name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
  return avatar
    ? <img src={avatar} alt={name} className="w-9 h-9 rounded-full object-cover" />
    : (
      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
        {initials}
      </div>
    )
}

// ── Section header ────────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
      {children}
    </h3>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface OrderDetailModalProps {
  orderId: string | null
  onClose: () => void
}

export function OrderDetailModal({ orderId, onClose }: OrderDetailModalProps) {
  const qc = useQueryClient()
  const { can } = usePermissions()

  // Sub-dialog states
  const [lightbox,       setLightbox]       = useState<string | null>(null)
  const [cancelOpen,     setCancelOpen]     = useState(false)
  const [cancelReason,   setCancelReason]   = useState('')
  const [refundOpen,     setRefundOpen]     = useState(false)
  const [reassignOpen,   setReassignOpen]   = useState(false)
  const [selectedDriver, setSelectedDriver] = useState('')
  const [forceOpen,      setForceOpen]      = useState(false)
  const [forceStatus,    setForceStatus]    = useState<OrderStatus>('delivered')
  const [forceNote,      setForceNote]      = useState('')
  const [noteText,       setNoteText]       = useState('')
  const [noteLoading,    setNoteLoading]    = useState(false)
  const [actionLoading,  setActionLoading]  = useState(false)

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', orderId],
    queryFn:  () => OrdersApi.get(orderId!).then((r) => r.data),
    enabled:  !!orderId,
  })

  const { data: driversData } = useQuery({
    queryKey: ['drivers-available'],
    queryFn:  () => DriversApi.list({ status: 'active', limit: 100 }).then((r) => r.data),
    enabled:  reassignOpen,
  })
  const availableDrivers = driversData?.data ?? []

  // ── Action handlers ──────────────────────────────────────────────────────

  async function handleCancel() {
    if (!order) return
    setActionLoading(true)
    try {
      await OrdersApi.cancel(order.id, cancelReason)
      qc.invalidateQueries({ queryKey: ['orders'] })
      qc.invalidateQueries({ queryKey: ['order', order.id] })
      toast.success('Commande annulée.')
      setCancelOpen(false)
    } catch {
      toast.error('Erreur lors de l\'annulation.')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleReassign() {
    if (!order || !selectedDriver) return
    setActionLoading(true)
    try {
      await OrdersApi.reassign(order.id, selectedDriver)
      qc.invalidateQueries({ queryKey: ['orders'] })
      qc.invalidateQueries({ queryKey: ['order', order.id] })
      toast.success('Livreur réassigné.')
      setReassignOpen(false)
      setSelectedDriver('')
    } catch {
      toast.error('Erreur lors de la réassignation.')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleForceStatus() {
    if (!order || !forceNote.trim()) return
    setActionLoading(true)
    try {
      await OrdersApi.forceStatus(order.id, forceStatus, forceNote)
      qc.invalidateQueries({ queryKey: ['orders'] })
      qc.invalidateQueries({ queryKey: ['order', order.id] })
      toast.success('Statut mis à jour.')
      setForceOpen(false)
      setForceNote('')
    } catch {
      toast.error('Erreur lors du changement de statut.')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleAddNote() {
    if (!order || !noteText.trim()) return
    setNoteLoading(true)
    try {
      await OrdersApi.addNote(order.id, noteText)
      qc.invalidateQueries({ queryKey: ['order', order.id] })
      toast.success('Note ajoutée.')
      setNoteText('')
    } catch {
      toast.error('Erreur lors de l\'ajout de la note.')
    } finally {
      setNoteLoading(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      <Dialog.Root open={!!orderId} onOpenChange={(v) => !v && onClose()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col"
            aria-describedby={undefined}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
              <div className="flex items-center gap-3">
                <Dialog.Title className="text-lg font-bold font-display text-dark">
                  Commande <span className="font-mono text-base">{orderId?.slice(0, 8)}…</span>
                </Dialog.Title>
                {order && <StatusBadge status={order.status} />}
              </div>
              <Dialog.Close asChild>
                <button className="text-gray-400 hover:text-dark transition-colors p-1 rounded">
                  <X size={18} />
                </button>
              </Dialog.Close>
            </div>

            {/* Body */}
            {isLoading || !order ? (
              <div className="flex-1 flex items-center justify-center py-16">
                <Loader2 size={28} className="animate-spin text-primary" />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] min-h-full">

                  {/* ── Left column ─────────────────────────────────────── */}
                  <div className="px-6 py-5 space-y-6 border-r border-gray-100">

                    {/* Client & Driver */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <SectionTitle>Client</SectionTitle>
                        <div className="flex items-center gap-3">
                          <Avatar name={order.client.name} avatar={order.client.avatar} />
                          <div>
                            <p className="text-sm font-semibold text-dark">{order.client.name}</p>
                            <a
                              href={`tel:${order.client.phone}`}
                              className="text-xs text-gray-500 flex items-center gap-1 hover:text-primary"
                            >
                              <Phone size={11} />{order.client.phone}
                            </a>
                          </div>
                        </div>
                      </div>

                      <div>
                        <SectionTitle>Livreur</SectionTitle>
                        {order.driver ? (
                          <div className="flex items-center gap-3">
                            <Avatar name={order.driver.name} avatar={order.driver.avatar} />
                            <div>
                              <p className="text-sm font-semibold text-dark">{order.driver.name}</p>
                              <a
                                href={`tel:${order.driver.phone}`}
                                className="text-xs text-gray-500 flex items-center gap-1 hover:text-primary"
                              >
                                <Phone size={11} />{order.driver.phone}
                              </a>
                              <p className="text-xs text-gray-400 capitalize mt-0.5">{order.driver.vehicle}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-gray-400 italic">Aucun livreur assigné</p>
                        )}
                      </div>
                    </div>

                    {/* Order details */}
                    <div>
                      <SectionTitle>Détails de la commande</SectionTitle>
                      <div className="space-y-2 text-sm">
                        <div className="flex gap-2">
                          <MapPin size={14} className="text-gray-400 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs text-gray-400">Collecte</p>
                            <p className="text-gray-700">{order.pickupAddress}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 pl-6">
                          <ArrowRight size={12} className="text-gray-300" />
                          <span className="text-xs text-gray-400">{order.distance} km</span>
                        </div>
                        <div className="flex gap-2">
                          <MapPin size={14} className="text-primary flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs text-gray-400">Livraison</p>
                            <p className="text-gray-700">{order.deliveryAddress}</p>
                          </div>
                        </div>

                        <div className="flex gap-6 pt-2 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <Banknote size={14} className="text-gray-400" />
                            <span className="font-semibold text-dark">
                              {order.amount.toLocaleString('fr-FR')} FCFA
                            </span>
                            <span className="text-xs text-gray-400 capitalize">
                              · {order.paymentMethod}
                            </span>
                          </div>
                          {order.refundedAmount > 0 && (
                            <span className="text-xs text-error">
                              Remboursé : {order.refundedAmount.toLocaleString('fr-FR')} FCFA
                            </span>
                          )}
                          <span className="text-xs text-gray-500">Zone : {order.zone}</span>
                        </div>
                      </div>
                    </div>

                    {/* Photos */}
                    {(order.photos.pickup || order.photos.delivery) && (
                      <div>
                        <SectionTitle>Photos</SectionTitle>
                        <div className="flex gap-3">
                          {order.photos.pickup && (
                            <button
                              onClick={() => setLightbox(order.photos.pickup!)}
                              className="group relative"
                            >
                              <img
                                src={order.photos.pickup}
                                alt="Photo colis"
                                className="w-24 h-24 object-cover rounded-lg border border-gray-200 group-hover:opacity-80 transition-opacity"
                              />
                              <span className="absolute bottom-1 left-1 text-xs bg-black/60 text-white rounded px-1 py-0.5">
                                Colis
                              </span>
                            </button>
                          )}
                          {order.photos.delivery && (
                            <button
                              onClick={() => setLightbox(order.photos.delivery!)}
                              className="group relative"
                            >
                              <img
                                src={order.photos.delivery}
                                alt="Preuve livraison"
                                className="w-24 h-24 object-cover rounded-lg border border-gray-200 group-hover:opacity-80 transition-opacity"
                              />
                              <span className="absolute bottom-1 left-1 text-xs bg-black/60 text-white rounded px-1 py-0.5">
                                Livraison
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Notes internes */}
                    <div>
                      <SectionTitle>Notes internes</SectionTitle>
                      <div className="space-y-2 mb-3 max-h-36 overflow-y-auto">
                        {order.notes.length === 0 ? (
                          <p className="text-xs text-gray-400 italic">Aucune note</p>
                        ) : (
                          order.notes.map((note) => (
                            <div key={note.id} className="bg-gray-50 rounded-lg p-2.5">
                              <p className="text-xs text-gray-600 mb-1">{note.text}</p>
                              <p className="text-xs text-gray-400">
                                {note.author} · {format(new Date(note.createdAt), 'dd/MM à HH:mm', { locale: fr })}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2">
                        <div className="flex-1 relative">
                          <StickyNote size={13} className="absolute left-2.5 top-2.5 text-gray-400" />
                          <textarea
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            placeholder="Ajouter une note interne…"
                            rows={2}
                            className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-md text-xs resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!noteText.trim() || noteLoading}
                          onClick={handleAddNote}
                          className="self-end"
                        >
                          {noteLoading ? <Loader2 size={13} className="animate-spin" /> : 'Envoyer'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* ── Right column ─────────────────────────────────────── */}
                  <div className="px-5 py-5 space-y-6">

                    {/* Timeline */}
                    <div>
                      <SectionTitle>Historique</SectionTitle>
                      <ol className="relative border-l border-gray-200 ml-2 space-y-4">
                        {order.timeline.map((event, i) => {
                          const Icon = TIMELINE_ICONS[event.status] ?? Clock
                          const dot  = TIMELINE_COLORS[event.status] ?? 'bg-gray-400'
                          return (
                            <li key={i} className="ml-4">
                              <span className={`absolute -left-[9px] w-4 h-4 rounded-full ${dot} flex items-center justify-center`}>
                                <Icon size={9} className="text-white" />
                              </span>
                              <p className="text-xs font-semibold text-dark capitalize">
                                <StatusBadge status={event.status} className="text-[10px] px-1.5 py-0.5" />
                              </p>
                              <p className="text-[11px] text-gray-400 mt-0.5">
                                {format(new Date(event.timestamp), 'dd/MM à HH:mm', { locale: fr })}
                              </p>
                              {event.actor && (
                                <p className="text-[11px] text-gray-400">par {event.actor}</p>
                              )}
                              {event.note && (
                                <p className="text-[11px] text-gray-500 italic mt-0.5">{event.note}</p>
                              )}
                            </li>
                          )
                        })}
                      </ol>
                    </div>

                    {/* Actions */}
                    <div>
                      <SectionTitle>Actions</SectionTitle>
                      <div className="space-y-2">
                        {/* Reassign */}
                        {REASSIGNABLE.includes(order.status) && (can('orders.reassign') || can('orders.*')) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full justify-start gap-2 text-xs"
                            onClick={() => setReassignOpen(true)}
                          >
                            <RotateCcw size={13} />
                            Réassigner le livreur
                          </Button>
                        )}

                        {/* Force status */}
                        {FORCEABLE.includes(order.status) && can('orders.*') && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full justify-start gap-2 text-xs"
                            onClick={() => setForceOpen(true)}
                          >
                            <RefreshCw size={13} />
                            Forcer le statut
                          </Button>
                        )}

                        {/* Cancel */}
                        {CANCELLABLE.includes(order.status) && (can('orders.*') || can('orders.refund')) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full justify-start gap-2 text-xs text-error hover:text-error hover:bg-red-50 border-red-200"
                            onClick={() => setCancelOpen(true)}
                          >
                            <XCircle size={13} />
                            Annuler la commande
                          </Button>
                        )}

                        {/* Refund */}
                        {REFUNDABLE.includes(order.status)
                          && order.refundedAmount < order.amount
                          && (can('orders.refund') || can('orders.*') || can('finance.*')) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full justify-start gap-2 text-xs"
                            onClick={() => setRefundOpen(true)}
                          >
                            <Banknote size={13} />
                            Rembourser
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ── Sub-dialogs ────────────────────────────────────────────────── */}

      {/* Lightbox */}
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}

      {/* Cancel confirm */}
      {order && (
        <ConfirmDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          title="Annuler la commande"
          description={`Annuler la commande #${order.id.slice(0, 8)} ? Cette action ne peut pas être défaite.`}
          confirmLabel={actionLoading ? 'Annulation…' : 'Confirmer l\'annulation'}
          onConfirm={handleCancel}
          destructive
        />
      )}

      {/* Reassign driver */}
      {reassignOpen && (
        <Dialog.Root open={reassignOpen} onOpenChange={setReassignOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/60 z-[60]" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
              <Dialog.Title className="text-base font-semibold text-dark mb-4">
                Réassigner le livreur
              </Dialog.Title>
              <select
                value={selectedDriver}
                onChange={(e) => setSelectedDriver(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white mb-4 focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">Sélectionner un livreur actif…</option>
                {availableDrivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.vehicleType}
                  </option>
                ))}
              </select>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setReassignOpen(false)}>
                  Annuler
                </Button>
                <Button
                  className="flex-1"
                  disabled={!selectedDriver || actionLoading}
                  onClick={handleReassign}
                >
                  {actionLoading && <Loader2 size={13} className="animate-spin mr-1" />}
                  Réassigner
                </Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {/* Force status */}
      {forceOpen && (
        <Dialog.Root open={forceOpen} onOpenChange={setForceOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/60 z-[60]" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
              <Dialog.Title className="text-base font-semibold text-dark mb-4">
                Forcer le statut
              </Dialog.Title>
              <div className="space-y-3 mb-4">
                <select
                  value={forceStatus}
                  onChange={(e) => setForceStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <textarea
                  value={forceNote}
                  onChange={(e) => setForceNote(e.target.value)}
                  placeholder="Note obligatoire (raison du changement)…"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setForceOpen(false)}>
                  Annuler
                </Button>
                <Button
                  className="flex-1"
                  disabled={!forceNote.trim() || actionLoading}
                  onClick={handleForceStatus}
                >
                  {actionLoading && <Loader2 size={13} className="animate-spin mr-1" />}
                  Appliquer
                </Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {/* Refund */}
      {order && (
        <RefundDialog
          open={refundOpen}
          onOpenChange={setRefundOpen}
          orderId={order.id}
          totalAmount={order.amount}
          alreadyRefunded={order.refundedAmount}
        />
      )}
    </>
  )
}
