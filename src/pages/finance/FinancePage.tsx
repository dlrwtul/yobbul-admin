import { useState, type ReactElement } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { toast } from 'sonner'
import {
  TrendingUp, ArrowDownLeft, ArrowUpRight, RefreshCw, Plus, Ban,
  Download, Loader2, CheckCircle2, Clock, XCircle, AlertCircle,
} from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import * as XLSX from 'xlsx'
import { Button } from '@/components/ui/button'
import {
  FinanceApi,
  type TransactionFilters,
  type TransactionType,
  type TransactionStatus,
  type PromoType,
  type PromoTargeting,
  type PayoutStatus,
} from '@/api/finance.api'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(n: number) {
  return n.toLocaleString('fr-FR') + ' FCFA'
}

function fmtDelta(d: number) {
  const sign = d >= 0 ? '+' : ''
  return `${sign}${d.toFixed(1)}%`
}

const TX_TYPE_LABELS: Record<TransactionType, string> = {
  order_payment:   'Paiement commande',
  driver_payout:   'Virement livreur',
  refund:          'Remboursement',
  promo_discount:  'Remise promo',
  credit:          'Crédit',
  fee:             'Frais plateforme',
}

const TX_STATUS_STYLES: Record<TransactionStatus, string> = {
  success: 'text-green-600 bg-green-50',
  pending: 'text-yellow-600 bg-yellow-50',
  failed:  'text-red-600 bg-red-50',
}
const TX_STATUS_LABELS: Record<TransactionStatus, string> = {
  success: 'Succès', pending: 'En attente', failed: 'Échoué',
}

const PAYOUT_STATUS_ICONS: Record<PayoutStatus, ReactElement> = {
  idle:    <span className="w-2 h-2 rounded-full bg-gray-300 inline-block" />,
  pending: <Loader2 size={13} className="animate-spin text-yellow-500" />,
  success: <CheckCircle2 size={13} className="text-green-500" />,
  failed:  <XCircle size={13} className="text-red-500" />,
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  wave: 'Wave', cinetpay: 'CinetPay', cash: 'Cash', credits: 'Crédits',
}

const MIN_PAYOUT_BALANCE = 2000

// ── Overview tab ──────────────────────────────────────────────────────────────

function OverviewTab() {
  const { data: kpis, isLoading: loadingKpis } = useQuery({
    queryKey:        ['finance-kpis'],
    queryFn:         () => FinanceApi.kpis().then((r) => r.data),
    refetchInterval: 30_000,
  })
  const { data: chart = [] } = useQuery({
    queryKey: ['finance-chart', 30],
    queryFn:  () => FinanceApi.revenueChart(30).then((r) => r.data),
  })

  const kpiCards = kpis
    ? [
        {
          label: 'Revenu du jour',
          value: fmt(kpis.dailyRevenue),
          delta: fmtDelta(kpis.dailyDelta),
          up: kpis.dailyDelta >= 0,
        },
        {
          label: 'Revenu hebdo',
          value: fmt(kpis.weeklyRevenue),
          delta: fmtDelta(kpis.weeklyDelta),
          up: kpis.weeklyDelta >= 0,
        },
        {
          label: 'Revenu mensuel',
          value: fmt(kpis.monthlyRevenue),
          delta: fmtDelta(kpis.monthlyDelta),
          up: kpis.monthlyDelta >= 0,
        },
        {
          label: 'Commissions (mois)',
          value: fmt(kpis.monthlyCommissions),
          delta: null,
          up: true,
        },
        {
          label: 'Virements (mois)',
          value: fmt(kpis.monthlyPayouts),
          delta: null,
          up: false,
        },
        {
          label: 'Remboursements (mois)',
          value: fmt(kpis.monthlyRefunds),
          delta: null,
          up: false,
        },
      ]
    : []

  return (
    <div className="space-y-6">
      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {loadingKpis
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 p-4 animate-pulse">
                <div className="h-3 bg-gray-100 rounded w-24 mb-3" />
                <div className="h-6 bg-gray-100 rounded w-32" />
              </div>
            ))
          : kpiCards.map((c) => (
              <div key={c.label} className="bg-white rounded-xl border border-gray-200 p-4">
                <p className="text-xs text-gray-500 mb-1">{c.label}</p>
                <p className="text-lg font-bold text-dark">{c.value}</p>
                {c.delta && (
                  <span className={`flex items-center gap-1 text-xs font-medium mt-1 ${c.up ? 'text-green-600' : 'text-red-500'}`}>
                    {c.up ? <ArrowUpRight size={12} /> : <ArrowDownLeft size={12} />}
                    {c.delta} vs période préc.
                  </span>
                )}
              </div>
            ))
        }
      </div>

      {/* Revenue chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-dark mb-4">Revenus & commissions — 30 jours</h2>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chart} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => format(parseISO(d), 'dd/MM', { locale: fr })}
              tick={{ fontSize: 11 }}
            />
            <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
            <Tooltip
              formatter={(v, name) => [fmt(v as number), name === 'revenue' ? 'Revenu' : 'Commissions']}
              labelFormatter={(l) => format(parseISO(l as string), 'dd MMM', { locale: fr })}
            />
            <Legend formatter={(v) => v === 'revenue' ? 'Revenu' : 'Commissions'} />
            <Line type="monotone" dataKey="revenue"     stroke="#FF6B2B" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="commissions" stroke="#0F3460" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ── Transactions tab ──────────────────────────────────────────────────────────

const TX_TYPES: TransactionType[] = [
  'order_payment', 'driver_payout', 'refund', 'promo_discount', 'credit', 'fee',
]
const TX_STATUSES: TransactionStatus[] = ['success', 'pending', 'failed']

function TransactionsTab() {
  const [filters, setFilters] = useState<TransactionFilters>({ page: 1, limit: 50 })
  const [exporting, setExporting] = useState(false)

  function patch(partial: Partial<TransactionFilters>) {
    setFilters((f) => ({ ...f, ...partial, page: 1 }))
  }

  const { data, isLoading, isFetching } = useQuery({
    queryKey:       ['transactions', filters],
    queryFn:        () => FinanceApi.transactions(filters).then((r) => r.data),
    placeholderData: (prev) => prev,
  })

  const transactions = data?.data ?? []
  const total        = data?.total ?? 0
  const pageCount    = Math.max(1, Math.ceil(total / (filters.limit ?? 50)))

  async function exportXlsx() {
    setExporting(true)
    try {
      const res  = await FinanceApi.transactions({ ...filters, page: 1, limit: 10_000 })
      const rows = res.data.data.map((t) => ({
        ID:          t.id,
        Type:        TX_TYPE_LABELS[t.type],
        Statut:      TX_STATUS_LABELS[t.status],
        Montant:     t.amount,
        'Méthode':   PAYMENT_METHOD_LABELS[t.paymentMethod] ?? t.paymentMethod,
        Référence:   t.reference,
        Client:      t.clientName ?? '',
        Livreur:     t.driverName ?? '',
        Date:        format(parseISO(t.createdAt), 'dd/MM/yyyy HH:mm', { locale: fr }),
      }))
      const ws  = XLSX.utils.json_to_sheet(rows)
      ws['!cols'] = [14, 22, 14, 12, 14, 20, 20, 20, 18].map((w) => ({ wch: w }))
      const wb  = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Transactions')
      XLSX.writeFile(wb, `transactions-${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
    } catch {
      toast.error('Erreur lors de l\'export.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Type</label>
            <select
              value={filters.type ?? ''}
              onChange={(e) => patch({ type: (e.target.value as TransactionType) || undefined })}
              className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">Tous les types</option>
              {TX_TYPES.map((t) => <option key={t} value={t}>{TX_TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Statut</label>
            <select
              value={filters.status ?? ''}
              onChange={(e) => patch({ status: (e.target.value as TransactionStatus) || undefined })}
              className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">Tous</option>
              {TX_STATUSES.map((s) => <option key={s} value={s}>{TX_STATUS_LABELS[s]}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Méthode</label>
            <select
              value={filters.paymentMethod ?? ''}
              onChange={(e) => patch({ paymentMethod: e.target.value || undefined })}
              className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">Toutes</option>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Du</label>
            <input
              type="date"
              value={filters.dateFrom ?? ''}
              onChange={(e) => patch({ dateFrom: e.target.value || undefined })}
              className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Au</label>
            <input
              type="date"
              value={filters.dateTo ?? ''}
              onChange={(e) => patch({ dateTo: e.target.value || undefined })}
              className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs text-gray-500 mb-1">Recherche</label>
            <input
              type="text"
              placeholder="Réf., client, livreur…"
              value={filters.search ?? ''}
              onChange={(e) => patch({ search: e.target.value || undefined })}
              className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={exportXlsx}
            disabled={exporting}
          >
            {exporting
              ? <Loader2 size={13} className="animate-spin" />
              : <Download size={13} />
            }
            Exporter
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className={`overflow-x-auto transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Référence</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Statut</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Montant</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Méthode</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Client</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Livreur</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Date</th>
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-b border-gray-50 animate-pulse">
                      {Array.from({ length: 8 }).map((__, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-3 bg-gray-100 rounded w-20" />
                        </td>
                      ))}
                    </tr>
                  ))
                : transactions.length === 0
                ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
                      Aucune transaction trouvée.
                    </td>
                  </tr>
                  )
                : transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-gray-600">{tx.reference}</td>
                      <td className="px-4 py-3 text-xs">{TX_TYPE_LABELS[tx.type]}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TX_STATUS_STYLES[tx.status]}`}>
                          {TX_STATUS_LABELS[tx.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-dark">
                        {tx.amount.toLocaleString('fr-FR')} FCFA
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 capitalize">
                        {PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">{tx.clientName ?? '-'}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{tx.driverName ?? '-'}</td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {format(parseISO(tx.createdAt), 'dd/MM/yy HH:mm', { locale: fr })}
                      </td>
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isLoading && total > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">
              {total.toLocaleString('fr-FR')} transaction{total !== 1 ? 's' : ''}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={(filters.page ?? 1) <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}
              >
                Précédent
              </Button>
              <span className="text-xs text-gray-600">
                {filters.page ?? 1} / {pageCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={(filters.page ?? 1) >= pageCount}
                onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Payouts tab ───────────────────────────────────────────────────────────────

function PayoutsTab() {
  const qc = useQueryClient()
  const [virerToutOpen, setVirerToutOpen] = useState(false)
  const [individualLoading, setIndividualLoading] = useState<Record<string, boolean>>({})

  const { data: payouts = [], isLoading } = useQuery({
    queryKey:        ['pending-payouts'],
    queryFn:         () => FinanceApi.pendingPayouts().then((r) => r.data),
    refetchInterval: 20_000,
  })

  const virerToutMutation = useMutation({
    mutationFn: () => FinanceApi.triggerAllPayouts().then((r) => r.data),
    onSuccess: (d) => {
      toast.success(`${d.triggered} virement${d.triggered !== 1 ? 's' : ''} déclenchés.`)
      qc.invalidateQueries({ queryKey: ['pending-payouts'] })
      setVirerToutOpen(false)
    },
    onError: () => toast.error('Erreur lors du déclenchement des virements.'),
  })

  async function triggerOne(driverId: string) {
    setIndividualLoading((s) => ({ ...s, [driverId]: true }))
    try {
      const res = await FinanceApi.triggerPayout(driverId)
      if (res.data.status === 'pending' || res.data.status === 'success') {
        toast.success('Virement déclenché.')
      } else {
        toast.error('Le virement a échoué.')
      }
      qc.invalidateQueries({ queryKey: ['pending-payouts'] })
    } catch {
      toast.error('Erreur lors du virement.')
    } finally {
      setIndividualLoading((s) => ({ ...s, [driverId]: false }))
    }
  }

  const eligible = payouts.filter((p) => p.balance >= MIN_PAYOUT_BALANCE)

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {eligible.length} livreur{eligible.length !== 1 ? 's' : ''} éligibles (solde &ge; {fmt(MIN_PAYOUT_BALANCE)})
        </p>
        <Button
          size="sm"
          disabled={eligible.length === 0 || virerToutMutation.isPending}
          onClick={() => setVirerToutOpen(true)}
        >
          {virerToutMutation.isPending && <Loader2 size={13} className="animate-spin" />}
          <RefreshCw size={13} />
          Virer tout ({eligible.length})
        </Button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Livreur</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Téléphone</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Solde</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Dernier virement</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Statut</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-gray-50 animate-pulse">
                    {Array.from({ length: 6 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-3 bg-gray-100 rounded w-24" />
                      </td>
                    ))}
                  </tr>
                ))
              : payouts.length === 0
              ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                    Aucun virement en attente.
                  </td>
                </tr>
                )
              : payouts.map((p) => {
                  const ineligible = p.balance < MIN_PAYOUT_BALANCE
                  return (
                    <tr
                      key={p.driverId}
                      className={`border-b border-gray-50 transition-colors ${ineligible ? 'opacity-50' : 'hover:bg-gray-50'}`}
                    >
                      <td className="px-4 py-3 font-medium text-dark">{p.driverName}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{p.driverPhone}</td>
                      <td className="px-4 py-3 text-right font-semibold text-dark">
                        {p.balance.toLocaleString('fr-FR')} FCFA
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {p.lastPayoutAt
                          ? format(parseISO(p.lastPayoutAt), 'dd/MM/yy', { locale: fr })
                          : 'Jamais'
                        }
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1.5 text-xs">
                          {PAYOUT_STATUS_ICONS[p.payoutStatus]}
                          {p.payoutStatus === 'idle' ? 'En attente' :
                           p.payoutStatus === 'pending' ? 'En cours' :
                           p.payoutStatus === 'success' ? 'Effectué' : 'Échoué'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={ineligible || individualLoading[p.driverId] || p.payoutStatus === 'pending'}
                          onClick={() => triggerOne(p.driverId)}
                        >
                          {individualLoading[p.driverId]
                            ? <Loader2 size={12} className="animate-spin" />
                            : null
                          }
                          Virer
                        </Button>
                      </td>
                    </tr>
                  )
                })
            }
          </tbody>
        </table>
      </div>

      {/* Virer tout confirm dialog */}
      <Dialog.Root open={virerToutOpen} onOpenChange={setVirerToutOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
            <Dialog.Title className="text-base font-semibold text-dark mb-2">
              Virer tous les livreurs éligibles
            </Dialog.Title>
            <p className="text-sm text-gray-600 mb-6">
              Vous allez déclencher <strong>{eligible.length} virement{eligible.length !== 1 ? 's' : ''}</strong> pour un
              total de <strong>{fmt(eligible.reduce((s, p) => s + p.balance, 0))}</strong>. Cette action est irréversible.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setVirerToutOpen(false)}>
                Annuler
              </Button>
              <Button
                className="flex-1"
                disabled={virerToutMutation.isPending}
                onClick={() => virerToutMutation.mutate()}
              >
                {virerToutMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                Confirmer
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

// ── Promo codes tab ───────────────────────────────────────────────────────────

function PromoCodesTab() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const LIMIT = 20
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    code:       '',
    type:       'percent' as PromoType,
    value:      '',
    usageLimit: '',
    expiresAt:  '',
    targeting:  'all' as PromoTargeting,
  })
  const [creating, setCreating] = useState(false)
  const [disabling, setDisabling] = useState<Record<string, boolean>>({})

  const { data, isLoading } = useQuery({
    queryKey: ['promos', page],
    queryFn:  () => FinanceApi.promos({ page, limit: LIMIT }).then((r) => r.data),
    placeholderData: (prev) => prev,
  })

  const promos     = data?.data ?? []
  const total      = data?.total ?? 0
  const pageCount  = Math.max(1, Math.ceil(total / LIMIT))

  async function createPromo() {
    if (!form.code.trim() || !form.value) return
    setCreating(true)
    try {
      await FinanceApi.createPromo({
        code:       form.code.trim().toUpperCase(),
        type:       form.type,
        value:      parseFloat(form.value),
        usageLimit: form.usageLimit ? parseInt(form.usageLimit) : null,
        expiresAt:  form.expiresAt || null,
        targeting:  form.targeting,
      })
      toast.success('Code promo créé.')
      qc.invalidateQueries({ queryKey: ['promos'] })
      setShowForm(false)
      setForm({ code: '', type: 'percent', value: '', usageLimit: '', expiresAt: '', targeting: 'all' })
    } catch {
      toast.error('Erreur lors de la création.')
    } finally {
      setCreating(false)
    }
  }

  async function disablePromo(id: string) {
    setDisabling((s) => ({ ...s, [id]: true }))
    try {
      await FinanceApi.disablePromo(id)
      toast.success('Code promo désactivé.')
      qc.invalidateQueries({ queryKey: ['promos'] })
    } catch {
      toast.error('Erreur lors de la désactivation.')
    } finally {
      setDisabling((s) => ({ ...s, [id]: false }))
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{total} code{total !== 1 ? 's' : ''} promo</p>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus size={13} />
          Nouveau code
        </Button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="text-sm font-semibold text-dark mb-4">Nouveau code promo</h3>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Code <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="EX: BIENVENUE20"
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PromoType }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="percent">Pourcentage (%)</option>
                <option value="fixed">Montant fixe (FCFA)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">
                Valeur {form.type === 'percent' ? '(%)' : '(FCFA)'} <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                min={0}
                max={form.type === 'percent' ? 100 : undefined}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Limite d'utilisation</label>
              <input
                type="number"
                value={form.usageLimit}
                onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                placeholder="Illimitée"
                min={1}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Date d'expiration</label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Ciblage</label>
              <select
                value={form.targeting}
                onChange={(e) => setForm((f) => ({ ...f, targeting: e.target.value as PromoTargeting }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="all">Tous les utilisateurs</option>
                <option value="new_users">Nouveaux utilisateurs</option>
                <option value="inactive">Utilisateurs inactifs</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Annuler</Button>
            <Button size="sm" disabled={!form.code.trim() || !form.value || creating} onClick={createPromo}>
              {creating && <Loader2 size={12} className="animate-spin" />}
              Créer
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Code</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Type</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Valeur</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Utilisations</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Conversion</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Expiration</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Statut</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-gray-50 animate-pulse">
                    {Array.from({ length: 8 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-3 bg-gray-100 rounded w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              : promos.length === 0
              ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
                    Aucun code promo.
                  </td>
                </tr>
                )
              : promos.map((p) => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-dark">{p.code}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {p.type === 'percent' ? 'Pourcentage' : 'Fixe'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-dark">
                      {p.type === 'percent' ? `${p.value}%` : `${p.value.toLocaleString('fr-FR')} FCFA`}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {p.usageCount}{p.usageLimit ? ` / ${p.usageLimit}` : ''}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-gray-600">
                      {(p.conversionRate * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {p.expiresAt
                        ? format(parseISO(p.expiresAt), 'dd/MM/yyyy', { locale: fr })
                        : 'Jamais'
                      }
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.active ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-500'}`}>
                        {p.active ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.active && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs text-red-500 border-red-200 hover:bg-red-50"
                          disabled={disabling[p.id]}
                          onClick={() => disablePromo(p.id)}
                        >
                          {disabling[p.id]
                            ? <Loader2 size={12} className="animate-spin" />
                            : <Ban size={12} />
                          }
                          Désactiver
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
            }
          </tbody>
        </table>

        {!isLoading && total > LIMIT && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">{total} codes</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Précédent
              </Button>
              <span className="text-xs text-gray-600">{page} / {pageCount}</span>
              <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>
                Suivant
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── FinancePage ───────────────────────────────────────────────────────────────

const TABS = [
  { id: 'overview',      label: 'Vue d\'ensemble' },
  { id: 'transactions',  label: 'Transactions' },
  { id: 'payouts',       label: 'Virements' },
  { id: 'promos',        label: 'Codes promo' },
] as const

type TabId = typeof TABS[number]['id']

export function FinancePage() {
  const [tab, setTab] = useState<TabId>('overview')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-dark">Finances & Paiements</h1>
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                tab === t.id
                  ? 'bg-white text-dark shadow-sm'
                  : 'text-gray-500 hover:text-dark'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview'     && <OverviewTab />}
      {tab === 'transactions' && <TransactionsTab />}
      {tab === 'payouts'      && <PayoutsTab />}
      {tab === 'promos'       && <PromoCodesTab />}
    </div>
  )
}
