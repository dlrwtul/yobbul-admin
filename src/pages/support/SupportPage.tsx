import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { differenceInMinutes, formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { AlertTriangle, Clock } from 'lucide-react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  TicketsApi,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
  type TicketType,
  type TicketFilters,
} from '@/api/tickets.api'
import { useUIStore } from '@/store/ui.store'

// ── Constants ─────────────────────────────────────────────────────────────────

const SLA_MINUTES = 120

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  urgent: 'bg-red-600 text-white',
  high:   'bg-orange-500 text-white',
  normal: 'bg-yellow-400 text-white',
  low:    'bg-gray-300 text-gray-700',
}
const PRIORITY_LABELS: Record<TicketPriority, string> = {
  urgent: 'Urgent', high: 'Haute', normal: 'Normale', low: 'Basse',
}

const TYPE_LABELS: Record<TicketType, string> = {
  refund_request:    'Remboursement',
  delivery_issue:    'Livraison',
  driver_complaint:  'Livreur',
  payment_issue:     'Paiement',
  app_bug:           'Bug app',
  other:             'Autre',
}

// ── SLA cell ──────────────────────────────────────────────────────────────────

function SlaCell({ ticket }: { ticket: Ticket }) {
  const reference   = ticket.lastReply ?? ticket.createdAt
  const minutesAgo  = differenceInMinutes(new Date(), new Date(reference))
  const overSla     = minutesAgo > SLA_MINUTES && ticket.status !== 'resolved' && ticket.status !== 'closed'
  const relative    = formatDistanceToNow(new Date(reference), { addSuffix: true, locale: fr })

  return (
    <div className={`flex items-center gap-1 text-xs ${overSla ? 'text-error font-semibold' : 'text-gray-500'}`}>
      {overSla ? <AlertTriangle size={11} /> : <Clock size={11} />}
      <span>{relative}</span>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function SupportPage() {
  const navigate = useNavigate()
  const setUrgentUnassigned = useUIStore((s) => s.setUrgentUnassigned)

  const [priority,  setPriority]  = useState<TicketPriority | ''>('')
  const [status,    setStatus]    = useState<TicketStatus | ''>('')
  const [type,      setType]      = useState<TicketType | ''>('')
  const [agentId,   setAgentId]   = useState('')
  const [dateFrom,  setDateFrom]  = useState('')
  const [dateTo,    setDateTo]    = useState('')
  const [page,      setPage]      = useState(1)

  const filters: TicketFilters = {
    ...(priority && { priority }),
    ...(status   && { status }),
    ...(type     && { type }),
    ...(agentId  && { agentId }),
    ...(dateFrom && { dateFrom }),
    ...(dateTo   && { dateTo }),
    page,
    limit: 50,
  }

  const { data, isLoading } = useQuery({
    queryKey:        ['tickets', filters],
    queryFn:         () => TicketsApi.list(filters).then((r) => r.data),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })

  const { data: agents = [] } = useQuery({
    queryKey: ['agents'],
    queryFn:  () => TicketsApi.listAgents().then((r) => r.data),
  })

  // Poll urgent-unassigned count for sidebar badge
  useQuery({
    queryKey: ['urgent-unassigned-count'],
    queryFn:  async () => {
      const { data: d } = await TicketsApi.urgentUnassignedCount()
      setUrgentUnassigned(d.count)
      return d.count
    },
    refetchInterval: 60_000,
  })

  const tickets   = data?.data  ?? []
  const total     = data?.total ?? 0
  const pageCount = Math.ceil(total / 50)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-dark">Support & Réclamations</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {isLoading ? 'Chargement…' : `${total.toLocaleString('fr-FR')} ticket${total !== 1 ? 's' : ''}`}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select
          value={priority}
          onChange={(e) => { setPriority(e.target.value as TicketPriority | ''); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Toutes priorités</option>
          {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value as TicketStatus | ''); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Tous les statuts</option>
          <option value="open">Ouvert</option>
          <option value="in_progress">En cours</option>
          <option value="waiting">En attente</option>
          <option value="resolved">Résolu</option>
          <option value="closed">Fermé</option>
        </select>

        <select
          value={type}
          onChange={(e) => { setType(e.target.value as TicketType | ''); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Tous les types</option>
          {(Object.entries(TYPE_LABELS) as [TicketType, string][]).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>

        {agents.length > 0 && (
          <select
            value={agentId}
            onChange={(e) => { setAgentId(e.target.value); setPage(1) }}
            className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Tous les agents</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <span className="text-gray-300 self-center">—</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); setPage(1) }}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              {['ID', 'Expéditeur', 'Sujet', 'Type', 'Priorité', 'Statut', 'Agent', 'Activité / SLA'].map((h) => (
                <th key={h} className="px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-gray-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              : tickets.length === 0
              ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
                    Aucun ticket trouvé
                  </td>
                </tr>
              )
              : tickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => navigate(`/support/${t.id}`)}
                    className={`border-b border-gray-100 hover:bg-orange-50/40 cursor-pointer transition-colors ${
                      t.priority === 'urgent' && !t.assignedTo ? 'bg-red-50/30' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">
                      {t.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-dark">{t.senderName}</p>
                      <p className="text-xs text-gray-400 capitalize">{t.senderType}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-dark max-w-xs truncate">{t.subject}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {TYPE_LABELS[t.type]}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${PRIORITY_STYLES[t.priority]}`}>
                        {PRIORITY_LABELS[t.priority]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {t.assignedToName
                        ? t.assignedToName
                        : <span className="text-xs text-gray-400 italic">Non assigné</span>
                      }
                    </td>
                    <td className="px-4 py-3">
                      <SlaCell ticket={t} />
                    </td>
                  </tr>
                ))
            }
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
