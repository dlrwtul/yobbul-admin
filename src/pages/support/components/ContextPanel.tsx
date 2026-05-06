import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { toast } from 'sonner'
import { ExternalLink, Banknote, Coins, UserX, ArrowUpCircle, Loader2 } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import {
  TicketsApi,
  type TicketDetail,
  type TicketPriority,
  type TicketStatus,
} from '@/api/tickets.api'

// ── Helpers ───────────────────────────────────────────────────────────────────

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  urgent: 'Urgent', high: 'Haute', normal: 'Normale', low: 'Basse',
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
      {children}
    </h3>
  )
}

// ── Credit dialog ─────────────────────────────────────────────────────────────

function CreditDialog({
  open, onOpenChange, ticketId,
}: { open: boolean; onOpenChange: (v: boolean) => void; ticketId: string }) {
  const qc = useQueryClient()
  const [amount,  setAmount]  = useState('')
  const [note,    setNote]    = useState('')
  const [loading, setLoading] = useState(false)

  async function submit() {
    const n = parseFloat(amount)
    if (isNaN(n) || n <= 0) return
    setLoading(true)
    try {
      await TicketsApi.credit(ticketId, n, note)
      qc.invalidateQueries({ queryKey: ['ticket', ticketId] })
      toast.success('Crédit accordé avec succès.')
      onOpenChange(false)
      setAmount(''); setNote('')
    } catch {
      toast.error('Erreur lors du crédit.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
          <Dialog.Title className="text-base font-semibold text-dark mb-4">
            Créditer le client
          </Dialog.Title>
          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant (FCFA)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={1}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Note</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button className="flex-1" disabled={!amount || loading} onClick={submit}>
              {loading && <Loader2 size={13} className="animate-spin mr-1" />}
              Créditer
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// ── Escalate dialog ───────────────────────────────────────────────────────────

function EscalateDialog({
  open, onOpenChange, ticketId,
}: { open: boolean; onOpenChange: (v: boolean) => void; ticketId: string }) {
  const qc = useQueryClient()
  const [note,    setNote]    = useState('')
  const [loading, setLoading] = useState(false)

  async function submit() {
    if (!note.trim()) return
    setLoading(true)
    try {
      await TicketsApi.escalate(ticketId, note)
      qc.invalidateQueries({ queryKey: ['ticket', ticketId] })
      qc.invalidateQueries({ queryKey: ['tickets'] })
      toast.success('Ticket escaladé.')
      onOpenChange(false)
      setNote('')
    } catch {
      toast.error('Erreur lors de l\'escalade.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
          <Dialog.Title className="text-base font-semibold text-dark mb-4">
            Escalader le ticket
          </Dialog.Title>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Motif d'escalade <span className="text-error">*</span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Décrivez pourquoi ce ticket nécessite une escalade…"
              rows={3}
              className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button
              className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
              disabled={!note.trim() || loading}
              onClick={submit}
            >
              {loading && <Loader2 size={13} className="animate-spin mr-1" />}
              Escalader
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// ── ContextPanel ──────────────────────────────────────────────────────────────

interface ContextPanelProps {
  ticket:  TicketDetail
  agents:  { id: string; name: string }[]
}

export function ContextPanel({ ticket, agents }: ContextPanelProps) {
  const qc = useQueryClient()

  const [creditOpen,   setCreditOpen]   = useState(false)
  const [escalateOpen, setEscalateOpen] = useState(false)
  const [savingField,  setSavingField]  = useState<string | null>(null)

  async function updateField(field: string, value: string) {
    setSavingField(field)
    try {
      if (field === 'status') {
        await TicketsApi.updateStatus(ticket.id, value as TicketStatus)
      } else if (field === 'priority') {
        await TicketsApi.updatePriority(ticket.id, value as TicketPriority)
      } else if (field === 'agent') {
        await TicketsApi.assign(ticket.id, value)
      }
      qc.invalidateQueries({ queryKey: ['ticket', ticket.id] })
      qc.invalidateQueries({ queryKey: ['tickets'] })
    } catch {
      toast.error('Erreur lors de la mise à jour.')
    } finally {
      setSavingField(null)
    }
  }

  const senderProfilePath = ticket.senderType === 'client'
    ? `/clients/${ticket.senderId}`
    : `/drivers/${ticket.senderId}`

  return (
    <div className="space-y-4">

      {/* ── Sender profile ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <SectionTitle>Expéditeur</SectionTitle>
        <div className="flex items-center gap-3 mb-3">
          {ticket.sender.avatar
            ? <img src={ticket.sender.avatar} alt={ticket.sender.name} className="w-10 h-10 rounded-full object-cover" />
            : (
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                {ticket.sender.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
              </div>
            )
          }
          <div className="min-w-0">
            <p className="text-sm font-semibold text-dark truncate">{ticket.sender.name}</p>
            <p className="text-xs text-gray-500">{ticket.sender.phone}</p>
            {ticket.sender.email && (
              <p className="text-xs text-gray-500 truncate">{ticket.sender.email}</p>
            )}
          </div>
        </div>
        <p className="text-xs text-gray-400 mb-3">
          {ticket.sender.totalTickets} ticket{ticket.sender.totalTickets !== 1 ? 's' : ''} au total
        </p>
        <Link
          to={senderProfilePath}
          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          Voir le profil <ExternalLink size={11} />
        </Link>
      </div>

      {/* ── Linked order ── */}
      {ticket.linkedOrder && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <SectionTitle>Commande liée</SectionTitle>
          <div className="space-y-1.5 text-xs text-gray-600 mb-3">
            <div className="flex justify-between">
              <span className="text-gray-400">ID</span>
              <span className="font-mono">{ticket.linkedOrder.id.slice(0, 8)}…</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Statut</span>
              <StatusBadge status={ticket.linkedOrder.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Montant</span>
              <span className="font-semibold text-dark">
                {ticket.linkedOrder.amount.toLocaleString('fr-FR')} FCFA
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Paiement</span>
              <span className="capitalize">{ticket.linkedOrder.paymentMethod}</span>
            </div>
          </div>
          <Link
            to={`/orders?highlight=${ticket.linkedOrder.id}`}
            className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Voir la commande <ExternalLink size={11} />
          </Link>
        </div>
      )}

      {/* ── Quick actions ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <SectionTitle>Actions rapides</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {ticket.linkedOrder && (
            <Link to={`/orders?highlight=${ticket.linkedOrder.id}&action=refund`}>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-xs"
              >
                <Banknote size={13} />
                Rembourser
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            className="justify-start gap-2 text-xs"
            onClick={() => setCreditOpen(true)}
          >
            <Coins size={13} />
            Créditer
          </Button>
          {ticket.senderType === 'driver' && (
            <Link to={`/drivers/${ticket.senderId}`}>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-xs text-error border-red-200 hover:bg-red-50"
              >
                <UserX size={13} />
                Suspendre
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            className="justify-start gap-2 text-xs text-orange-600 border-orange-200 hover:bg-orange-50"
            onClick={() => setEscalateOpen(true)}
          >
            <ArrowUpCircle size={13} />
            Escalader
          </Button>
        </div>
      </div>

      {/* ── Inline field editors ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
        <SectionTitle>Gestion du ticket</SectionTitle>

        {/* Priority */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Priorité</label>
          <div className="relative">
            <select
              value={ticket.priority}
              onChange={(e) => updateField('priority', e.target.value)}
              disabled={savingField === 'priority'}
              className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
            >
              {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((p) => (
                <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
              ))}
            </select>
            {savingField === 'priority' && (
              <Loader2 size={13} className="absolute right-8 top-2.5 animate-spin text-gray-400" />
            )}
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Statut</label>
          <div className="relative">
            <select
              value={ticket.status}
              onChange={(e) => updateField('status', e.target.value)}
              disabled={savingField === 'status'}
              className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
            >
              <option value="open">Ouvert</option>
              <option value="in_progress">En cours</option>
              <option value="waiting">En attente</option>
              <option value="resolved">Résolu</option>
              <option value="closed">Fermé</option>
            </select>
            {savingField === 'status' && (
              <Loader2 size={13} className="absolute right-8 top-2.5 animate-spin text-gray-400" />
            )}
          </div>
        </div>

        {/* Agent */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Agent assigné</label>
          <div className="relative">
            <select
              value={ticket.assignedTo ?? ''}
              onChange={(e) => updateField('agent', e.target.value)}
              disabled={savingField === 'agent'}
              className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
            >
              <option value="">Non assigné</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            {savingField === 'agent' && (
              <Loader2 size={13} className="absolute right-8 top-2.5 animate-spin text-gray-400" />
            )}
          </div>
        </div>
      </div>

      {/* ── Action history ── */}
      {ticket.actions.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <SectionTitle>Historique des actions</SectionTitle>
          <ol className="space-y-3">
            {ticket.actions.map((action) => (
              <li key={action.id} className="flex gap-2.5">
                <div className="w-1.5 h-1.5 rounded-full bg-gray-300 flex-shrink-0 mt-1.5" />
                <div className="min-w-0">
                  <p className="text-xs text-dark">{action.description}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {action.actorName} · {format(new Date(action.createdAt), 'dd/MM à HH:mm', { locale: fr })}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Dialogs */}
      <CreditDialog
        open={creditOpen}
        onOpenChange={setCreditOpen}
        ticketId={ticket.id}
      />
      <EscalateDialog
        open={escalateOpen}
        onOpenChange={setEscalateOpen}
        ticketId={ticket.id}
      />
    </div>
  )
}
