import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OrdersApi, type RefundReason } from '@/api/orders.api'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

const REASON_LABELS: Record<RefundReason, string> = {
  product_missing:   'Produit manquant',
  delivery_failed:   'Livraison échouée',
  wrong_item:        'Mauvais article',
  customer_request:  'Demande client',
  other:             'Autre',
}

interface RefundDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderId: string
  totalAmount: number
  alreadyRefunded: number
}

export function RefundDialog({
  open, onOpenChange, orderId, totalAmount, alreadyRefunded,
}: RefundDialogProps) {
  const qc = useQueryClient()
  const maxAmount = totalAmount - alreadyRefunded

  const [amount, setAmount]         = useState(String(maxAmount))
  const [reason, setReason]         = useState<RefundReason>('other')
  const [reasonNote, setReasonNote] = useState('')
  const [channel, setChannel]       = useState<'wave' | 'credits'>('wave')
  const [loading, setLoading]       = useState(false)

  async function submit() {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0 || parsed > maxAmount) return
    setLoading(true)
    try {
      await OrdersApi.refund(orderId, { amount: parsed, reason, reasonNote, channel })
      qc.invalidateQueries({ queryKey: ['orders'] })
      qc.invalidateQueries({ queryKey: ['order', orderId] })
      toast.success('Remboursement initié avec succès.')
      onOpenChange(false)
    } catch {
      toast.error('Erreur lors du remboursement.')
    } finally {
      setLoading(false)
    }
  }

  function handleOpenChange(v: boolean) {
    if (!v) {
      // Reset on close
      setAmount(String(maxAmount))
      setReason('other')
      setReasonNote('')
      setChannel('wave')
    }
    onOpenChange(v)
  }

  const amountNum  = parseFloat(amount)
  const amountValid = !isNaN(amountNum) && amountNum > 0 && amountNum <= maxAmount

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-[60]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title className="text-lg font-semibold font-display text-dark">
              Rembourser la commande
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="text-gray-400 hover:text-dark transition-colors">
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-4">
            {/* Amount */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant (FCFA)
                <span className="ml-2 text-xs text-gray-400 font-normal">
                  max {maxAmount.toLocaleString('fr-FR')} FCFA
                </span>
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={1}
                max={maxAmount}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              {!amountValid && amount !== '' && (
                <p className="mt-1 text-xs text-error">
                  Montant invalide (entre 1 et {maxAmount.toLocaleString('fr-FR')} FCFA)
                </p>
              )}
            </div>

            {/* Reason select */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Motif</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as RefundReason)}
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              >
                {(Object.entries(REASON_LABELS) as [RefundReason, string][]).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            {/* Free text */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Détails <span className="text-gray-400 font-normal">(optionnel)</span>
              </label>
              <textarea
                value={reasonNote}
                onChange={(e) => setReasonNote(e.target.value)}
                rows={2}
                placeholder="Précisez le motif si nécessaire…"
                className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>

            {/* Channel */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Canal de remboursement</label>
              <div className="flex gap-3">
                {(['wave', 'credits'] as const).map((c) => (
                  <label
                    key={c}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 cursor-pointer text-sm font-medium transition-colors ${
                      channel === c
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="channel"
                      value={c}
                      checked={channel === c}
                      onChange={() => setChannel(c)}
                      className="sr-only"
                    />
                    {c === 'wave' ? 'Wave' : 'Yobbul Credits'}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <Button variant="outline" className="flex-1" onClick={() => handleOpenChange(false)}>
              Annuler
            </Button>
            <Button
              className="flex-1 bg-primary hover:bg-primary-light"
              disabled={!amountValid || loading}
              onClick={submit}
            >
              {loading && <Loader2 size={14} className="animate-spin mr-1" />}
              Confirmer le remboursement
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
