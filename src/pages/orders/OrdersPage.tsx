import { useEffect, useRef, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import * as XLSX from 'xlsx'
import { format } from 'date-fns'
import { Search, Download, ChevronDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OrdersApi, type OrderFilters, type OrderStatus } from '@/api/orders.api'
import { OrdersTable, PAGE_SIZE } from './components/OrdersTable'
import { OrderDetailModal } from './components/OrderDetailModal'
import type { PaginationState } from '@tanstack/react-table'

// ── Constants ─────────────────────────────────────────────────────────────────

const ALL_STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'pending',    label: 'En attente' },
  { value: 'searching',  label: 'Recherche' },
  { value: 'assigned',   label: 'Assigné' },
  { value: 'collecting', label: 'Collecte' },
  { value: 'collected',  label: 'Collecté' },
  { value: 'delivering', label: 'Livraison' },
  { value: 'delivered',  label: 'Livré' },
  { value: 'cancelled',  label: 'Annulé' },
  { value: 'failed',     label: 'Échoué' },
]

const PAYMENT_METHODS = [
  { value: '',         label: 'Tous les paiements' },
  { value: 'wave',     label: 'Wave' },
  { value: 'cinetpay', label: 'CinetPay' },
  { value: 'cash',     label: 'Cash' },
]

// ── Multi-select status dropdown ──────────────────────────────────────────────

function StatusMultiSelect({
  selected,
  onChange,
}: {
  selected: OrderStatus[]
  onChange: (v: OrderStatus[]) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  function toggle(value: OrderStatus) {
    onChange(selected.includes(value)
      ? selected.filter((s) => s !== value)
      : [...selected, value])
  }

  const label = selected.length === 0
    ? 'Tous les statuts'
    : selected.length === 1
      ? ALL_STATUSES.find((s) => s.value === selected[0])?.label ?? selected[0]
      : `${selected.length} statuts`

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-md text-sm bg-white hover:bg-gray-50 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        <span className="text-gray-700">{label}</span>
        {selected.length > 0 && (
          <span
            className="w-4 h-4 rounded-full bg-primary text-white text-[10px] flex items-center justify-center"
            onClick={(e) => { e.stopPropagation(); onChange([]) }}
          >
            ×
          </span>
        )}
        <ChevronDown size={13} className="text-gray-400" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-20 min-w-[180px]">
          {ALL_STATUSES.map(({ value, label: l }) => (
            <label
              key={value}
              className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm"
            >
              <input
                type="checkbox"
                checked={selected.includes(value)}
                onChange={() => toggle(value)}
                className="accent-primary"
              />
              <span className="text-gray-700">{l}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

// ── XLSX export ───────────────────────────────────────────────────────────────

async function exportXlsx(filters: OrderFilters) {
  const { data } = await OrdersApi.list({ ...filters, page: 1, limit: 10_000 })
  const rows = data.data.map((o) => ({
    'ID':              o.id,
    'Client':          o.client.name,
    'Téléphone':       o.client.phone,
    'Livreur':         o.driver?.name ?? '',
    'Statut':          o.status,
    'Montant (FCFA)':  o.amount,
    'Paiement':        o.paymentMethod,
    'Zone':            o.zone,
    'Adresse collecte': o.pickupAddress,
    'Adresse livraison': o.deliveryAddress,
    'Créée le':        o.createdAt,
  }))
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Commandes')
  XLSX.writeFile(wb, `commandes-${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function OrdersPage() {
  // Filter state
  const [statusFilter,   setStatusFilter]   = useState<OrderStatus[]>([])
  const [dateFrom,       setDateFrom]       = useState('')
  const [dateTo,         setDateTo]         = useState('')
  const [paymentMethod,  setPaymentMethod]  = useState('')
  const [searchInput,    setSearchInput]    = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [pagination,     setPagination]     = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE })
  const [selectedOrder,  setSelectedOrder]  = useState<string | null>(null)
  const [exporting,      setExporting]      = useState(false)

  // Search debounce 300ms
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPagination((p) => ({ ...p, pageIndex: 0 }))
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  // Reset page when filters change
  useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }))
  }, [statusFilter, dateFrom, dateTo, paymentMethod])

  const apiFilters: OrderFilters = {
    ...(statusFilter.length > 0 && { status: statusFilter }),
    ...(dateFrom         && { dateFrom }),
    ...(dateTo           && { dateTo }),
    ...(paymentMethod    && { paymentMethod }),
    ...(debouncedSearch  && { search: debouncedSearch }),
    page:  pagination.pageIndex + 1,
    limit: PAGE_SIZE,
  }

  const { data, isLoading, isFetching } = useQuery({
    queryKey:        ['orders', apiFilters],
    queryFn:         () => OrdersApi.list(apiFilters).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

  const hasActiveFilters =
    statusFilter.length > 0 || dateFrom || dateTo || paymentMethod || debouncedSearch

  function clearFilters() {
    setStatusFilter([])
    setDateFrom('')
    setDateTo('')
    setPaymentMethod('')
    setSearchInput('')
    setDebouncedSearch('')
  }

  async function handleExport() {
    setExporting(true)
    try {
      await exportXlsx(apiFilters)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-dark">Commandes</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isLoading
              ? 'Chargement…'
              : `${(data?.total ?? 0).toLocaleString('fr-FR')} commande${(data?.total ?? 0) !== 1 ? 's' : ''} trouvée${(data?.total ?? 0) !== 1 ? 's' : ''}`
            }
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          disabled={exporting || isLoading}
          className="gap-2"
        >
          <Download size={14} />
          {exporting ? 'Export…' : 'Exporter'}
        </Button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Rechercher ID, client…"
            className="pl-8 pr-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary w-52"
          />
        </div>

        {/* Status multi-select */}
        <StatusMultiSelect selected={statusFilter} onChange={setStatusFilter} />

        {/* Date range */}
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        />
        <span className="text-gray-300 text-sm">—</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        />

        {/* Payment method */}
        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        >
          {PAYMENT_METHODS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        {/* Clear filters */}
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-error transition-colors px-2 py-1"
          >
            <X size={12} />
            Effacer les filtres
          </button>
        )}
      </div>

      {/* Table */}
      <OrdersTable
        data={data?.data ?? []}
        total={data?.total ?? 0}
        isLoading={isLoading}
        isFetching={isFetching}
        pagination={pagination}
        onPaginationChange={setPagination}
        onRowClick={setSelectedOrder}
      />

      {/* Detail modal */}
      <OrderDetailModal
        orderId={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  )
}
