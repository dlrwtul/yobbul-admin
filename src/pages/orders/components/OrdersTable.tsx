import { useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
  type PaginationState,
} from '@tanstack/react-table'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Copy, Check, Eye, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import type { Order } from '@/api/orders.api'

// ── Copyable ID cell ──────────────────────────────────────────────────────────

function CopyId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  function copy(e: React.MouseEvent) {
    e.stopPropagation()
    navigator.clipboard.writeText(id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button
      onClick={copy}
      className="flex items-center gap-1.5 group font-mono text-xs text-gray-600 hover:text-dark transition-colors"
    >
      <span>{id.slice(0, 8)}…</span>
      {copied
        ? <Check size={11} className="text-success" />
        : <Copy size={11} className="opacity-0 group-hover:opacity-60 transition-opacity" />
      }
    </button>
  )
}

// ── Column definitions ────────────────────────────────────────────────────────

const col = createColumnHelper<Order>()

function buildColumns(onOpen: (id: string) => void) {
  return [
    col.accessor('id', {
      header: 'ID',
      cell: (i) => <CopyId id={i.getValue()} />,
      size: 110,
    }),
    col.accessor('client', {
      header: 'Client',
      cell: (i) => {
        const c = i.getValue()
        return (
          <div>
            <p className="text-sm font-medium text-dark">{c.name}</p>
            <p className="text-xs text-gray-400">{c.phone}</p>
          </div>
        )
      },
    }),
    col.accessor('driver', {
      header: 'Livreur',
      cell: (i) => {
        const d = i.getValue()
        return d
          ? <div>
              <p className="text-sm font-medium text-dark">{d.name}</p>
              <p className="text-xs text-gray-400 capitalize">{d.vehicle}</p>
            </div>
          : <span className="text-xs text-gray-400 italic">Non assigné</span>
      },
    }),
    col.accessor('status', {
      header: 'Statut',
      cell: (i) => <StatusBadge status={i.getValue()} />,
      size: 110,
    }),
    col.accessor('amount', {
      header: 'Montant',
      cell: (i) => (
        <span className="text-sm font-semibold text-dark tabular-nums">
          {i.getValue().toLocaleString('fr-FR')} FCFA
        </span>
      ),
      size: 130,
    }),
    col.accessor('paymentMethod', {
      header: 'Paiement',
      cell: (i) => (
        <span className="text-xs capitalize text-gray-600">{i.getValue()}</span>
      ),
      size: 90,
    }),
    col.accessor('zone', {
      header: 'Zone',
      cell: (i) => <span className="text-sm text-gray-700">{i.getValue()}</span>,
      size: 90,
    }),
    col.accessor('createdAt', {
      header: 'Créée le',
      cell: (i) => (
        <span className="text-xs text-gray-500 whitespace-nowrap">
          {formatDistanceToNow(new Date(i.getValue()), { addSuffix: true, locale: fr })}
        </span>
      ),
      size: 120,
    }),
    col.display({
      id: 'actions',
      header: '',
      cell: (i) => (
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={(e) => { e.stopPropagation(); onOpen(i.row.original.id) }}
          aria-label="Voir détails"
        >
          <Eye size={14} />
        </Button>
      ),
      size: 48,
    }),
  ]
}

// ── Component ─────────────────────────────────────────────────────────────────

interface OrdersTableProps {
  data: Order[]
  total: number
  isLoading: boolean
  isFetching: boolean
  pagination: PaginationState
  onPaginationChange: (p: PaginationState) => void
  onRowClick: (id: string) => void
}

const PAGE_SIZE = 50

export function OrdersTable({
  data, total, isLoading, isFetching, pagination, onPaginationChange, onRowClick,
}: OrdersTableProps) {
  const columns = buildColumns(onRowClick)

  const table = useReactTable({
    data,
    columns,
    manualPagination: true,
    rowCount: total,
    state: { pagination },
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater(pagination) : updater
      onPaginationChange(next)
    },
    getCoreRowModel: getCoreRowModel(),
  })

  const pageCount = Math.ceil(total / PAGE_SIZE)

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-14 bg-gray-100 rounded animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-gray-200 bg-gray-50">
                {hg.headers.map((h) => (
                  <th
                    key={h.id}
                    style={{ width: h.column.columnDef.size }}
                    className="px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap"
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className={isFetching ? 'opacity-60 transition-opacity' : ''}>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-gray-400">
                  Aucune commande trouvée
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick(row.original.id)}
                  className="border-b border-gray-100 hover:bg-orange-50/40 cursor-pointer transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">
        <p className="text-sm text-gray-500">
          Page {pagination.pageIndex + 1} sur {pageCount || 1}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft size={14} />
            Précédente
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Suivante
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  )
}

export { PAGE_SIZE }
