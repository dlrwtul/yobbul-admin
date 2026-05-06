import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { TicketsApi } from '@/api/tickets.api'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConversationPanel } from './components/ConversationPanel'
import { ContextPanel } from './components/ContextPanel'

const PRIORITY_STYLES: Record<string, string> = {
  urgent: 'bg-red-600 text-white',
  high:   'bg-orange-500 text-white',
  normal: 'bg-yellow-400 text-white',
  low:    'bg-gray-300 text-gray-700',
}
const PRIORITY_LABELS: Record<string, string> = {
  urgent: 'Urgent', high: 'Haute', normal: 'Normale', low: 'Basse',
}

const TYPE_LABELS: Record<string, string> = {
  refund_request:   'Remboursement',
  delivery_issue:   'Livraison',
  driver_complaint: 'Livreur',
  payment_issue:    'Paiement',
  app_bug:          'Bug app',
  other:            'Autre',
}

export function TicketDetailPage() {
  const { id }   = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: ticket, isLoading } = useQuery({
    queryKey:       ['ticket', id],
    queryFn:        () => TicketsApi.getDetail(id!).then((r) => r.data),
    enabled:        !!id,
    refetchInterval: 15_000,
  })

  const { data: agents = [] } = useQuery({
    queryKey: ['agents'],
    queryFn:  () => TicketsApi.listAgents().then((r) => r.data),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-primary" />
      </div>
    )
  }

  if (!ticket) {
    return (
      <div className="text-center py-20 text-gray-400 text-sm">
        Ticket introuvable.
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Back + header */}
      <div>
        <button
          onClick={() => navigate('/support')}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-dark transition-colors mb-3"
        >
          <ArrowLeft size={15} />
          Retour aux tickets
        </button>

        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold font-display text-dark">{ticket.subject}</h1>
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${PRIORITY_STYLES[ticket.priority]}`}>
                {PRIORITY_LABELS[ticket.priority]}
              </span>
              <StatusBadge status={ticket.status} />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              #{ticket.id.slice(0, 8)} · {TYPE_LABELS[ticket.type] ?? ticket.type}
              {ticket.assignedToName && ` · Assigné à ${ticket.assignedToName}`}
            </p>
          </div>
        </div>
      </div>

      {/* 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4" style={{ minHeight: '70vh' }}>
        {/* Left: conversation */}
        <div className="flex flex-col min-h-[500px] lg:min-h-0">
          <ConversationPanel ticket={ticket} />
        </div>

        {/* Right: context */}
        <div className="overflow-y-auto">
          <ContextPanel ticket={ticket} agents={agents} />
        </div>
      </div>
    </div>
  )
}
