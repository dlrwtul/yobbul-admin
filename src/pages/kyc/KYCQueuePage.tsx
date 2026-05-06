import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatDistanceToNow, differenceInHours } from 'date-fns'
import { fr } from 'date-fns/locale'
import { AlertTriangle, Clock, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DriversApi, type KYCEntry } from '@/api/drivers.api'
import { KYCReviewModal } from './components/KYCReviewModal'

const SLA_HOURS = 24

function AiScoreBadge({ score, confident }: { score: number; confident: boolean }) {
  const color = score >= 90 ? 'text-success' : score >= 70 ? 'text-warning' : 'text-error'
  return (
    <span className={`text-xs font-semibold ${color}`}>
      IA : {score}% confiance {confident ? '✓' : '⚠'}
    </span>
  )
}

function SlaIndicator({ submittedAt }: { submittedAt: string }) {
  const hoursAgo = differenceInHours(new Date(), new Date(submittedAt))
  if (hoursAgo < SLA_HOURS) {
    return (
      <div className="flex items-center gap-1 text-xs text-gray-500">
        <Clock size={11} />
        <span>{formatDistanceToNow(new Date(submittedAt), { addSuffix: true, locale: fr })}</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1 text-xs font-semibold text-error">
      <AlertTriangle size={11} />
      <span>SLA dépassé ({hoursAgo}h)</span>
    </div>
  )
}

function StatusChip({ status }: { status: KYCEntry['status'] }) {
  const styles: Record<KYCEntry['status'], string> = {
    pending:  'bg-yellow-100 text-yellow-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
  }
  const labels: Record<KYCEntry['status'], string> = {
    pending:  'En attente',
    approved: 'Approuvé',
    rejected: 'Rejeté',
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}

export function KYCQueuePage() {
  const [selectedKyc, setSelectedKyc] = useState<KYCEntry | null>(null)

  const { data: queue = [], isLoading } = useQuery({
    queryKey: ['kyc-queue'],
    queryFn:  () => DriversApi.kycQueue().then((r) => r.data),
    refetchInterval: 30_000,
  })

  // Sort: SLA-breaching first, then by oldest submission
  const sorted = [...queue].sort((a, b) => {
    const aOverdue = differenceInHours(new Date(), new Date(a.submittedAt)) >= SLA_HOURS
    const bOverdue = differenceInHours(new Date(), new Date(b.submittedAt)) >= SLA_HOURS
    if (aOverdue !== bOverdue) return aOverdue ? -1 : 1
    return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
  })

  const pending  = sorted.filter((e) => e.status === 'pending').length
  const overdue  = sorted.filter((e) =>
    e.status === 'pending' && differenceInHours(new Date(), new Date(e.submittedAt)) >= SLA_HOURS
  ).length

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-dark">File KYC</h1>
        <div className="flex items-center gap-4 mt-1">
          <span className="text-sm text-gray-500">{pending} dossier{pending !== 1 ? 's' : ''} en attente</span>
          {overdue > 0 && (
            <span className="flex items-center gap-1 text-sm font-semibold text-error">
              <AlertTriangle size={13} />
              {overdue} en retard (SLA &gt; {SLA_HOURS}h)
            </span>
          )}
        </div>
      </div>

      {/* Queue */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={24} className="animate-spin text-primary" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <CheckCircle2 size={40} className="text-success opacity-60" />
          <p className="text-sm">File vide — tous les dossiers ont été traités.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((entry) => {
            const isOverdue = entry.status === 'pending'
              && differenceInHours(new Date(), new Date(entry.submittedAt)) >= SLA_HOURS
            return (
              <div
                key={entry.id}
                className={`bg-white rounded-xl border p-4 flex items-center justify-between gap-4 flex-wrap ${
                  isOverdue ? 'border-red-200 bg-red-50/30' : 'border-gray-200'
                }`}
              >
                {/* Driver info */}
                <div className="flex items-center gap-3">
                  {entry.driverAvatar
                    ? <img src={entry.driverAvatar} alt={entry.driverName} className="w-10 h-10 rounded-full object-cover" />
                    : (
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                        {entry.driverName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                      </div>
                    )
                  }
                  <div>
                    <p className="text-sm font-semibold text-dark">{entry.driverName}</p>
                    <p className="text-xs text-gray-500">{entry.driverPhone}</p>
                  </div>
                </div>

                {/* Meta */}
                <div className="flex items-center gap-6 flex-wrap">
                  <SlaIndicator submittedAt={entry.submittedAt} />
                  <AiScoreBadge score={entry.aiScore} confident={entry.aiConfident} />
                  <StatusChip status={entry.status} />
                </div>

                {/* Action */}
                <Button
                  size="sm"
                  variant={entry.status === 'pending' ? 'default' : 'outline'}
                  className={entry.status === 'pending' ? 'bg-primary hover:bg-primary-light' : ''}
                  onClick={() => setSelectedKyc(entry)}
                >
                  {entry.status === 'pending' ? 'Examiner' : 'Voir le dossier'}
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Review modal */}
      {selectedKyc && (
        <KYCReviewModal
          entry={selectedKyc}
          onClose={() => setSelectedKyc(null)}
        />
      )}
    </div>
  )
}
