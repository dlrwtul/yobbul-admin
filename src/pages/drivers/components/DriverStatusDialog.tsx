import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Loader2, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DriversApi, type SuspendDuration } from '@/api/drivers.api'

type ActionType = 'activate' | 'suspend' | 'ban'

const SUSPEND_DURATIONS: { value: SuspendDuration; label: string }[] = [
  { value: '1d',         label: '1 jour' },
  { value: '3d',         label: '3 jours' },
  { value: '7d',         label: '7 jours' },
  { value: 'indefinite', label: 'Indéfini' },
]

const ACTION_CONFIG: Record<ActionType, { title: string; confirmLabel: string; destructive: boolean }> = {
  activate: { title: 'Activer le compte',    confirmLabel: 'Activer',   destructive: false },
  suspend:  { title: 'Suspendre le compte',  confirmLabel: 'Suspendre', destructive: true  },
  ban:      { title: 'Bannir définitivement', confirmLabel: 'Bannir',    destructive: true  },
}

interface DriverStatusDialogProps {
  open:         boolean
  onOpenChange: (open: boolean) => void
  action:       ActionType
  driverId:     string
  driverName:   string
}

export function DriverStatusDialog({
  open, onOpenChange, action, driverId, driverName,
}: DriverStatusDialogProps) {
  const qc = useQueryClient()
  const [justification, setJustification] = useState('')
  const [duration,      setDuration]      = useState<SuspendDuration>('1d')
  const [loading,       setLoading]       = useState(false)

  const cfg = ACTION_CONFIG[action]

  async function submit() {
    if (!justification.trim()) return
    setLoading(true)
    try {
      if (action === 'activate') {
        await DriversApi.activate(driverId, justification)
      } else if (action === 'suspend') {
        await DriversApi.suspend(driverId, duration, justification)
      } else {
        await DriversApi.ban(driverId, justification)
      }
      qc.invalidateQueries({ queryKey: ['drivers'] })
      qc.invalidateQueries({ queryKey: ['driver', driverId] })
      toast.success(
        action === 'activate' ? 'Compte activé. Le livreur a été notifié.'
          : action === 'suspend' ? 'Compte suspendu. Le livreur a été notifié.'
          : 'Compte banni. Le livreur a été notifié.',
      )
      handleClose()
    } catch {
      toast.error('Une erreur est survenue.')
    } finally {
      setLoading(false)
    }
  }

  function handleClose() {
    setJustification('')
    setDuration('1d')
    onOpenChange(false)
  }

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && handleClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title className="text-lg font-semibold font-display text-dark">
              {cfg.title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="text-gray-400 hover:text-dark"><X size={18} /></button>
            </Dialog.Close>
          </div>

          <p className="text-sm text-gray-600 mb-4">
            {action === 'activate'
              ? `Réactiver le compte de ${driverName} ?`
              : action === 'suspend'
              ? `Suspendre le compte de ${driverName}.`
              : `Bannir définitivement ${driverName}. Cette action est irréversible.`}
          </p>

          {action === 'suspend' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Durée</label>
              <div className="grid grid-cols-4 gap-2">
                {SUSPEND_DURATIONS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setDuration(value)}
                    className={`py-2 rounded-lg border-2 text-sm font-medium transition-colors ${
                      duration === value
                        ? 'border-error bg-red-50 text-error'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-5">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Justification <span className="text-error">*</span>
            </label>
            <textarea
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Décrivez la raison de cette action (obligatoire)…"
              rows={3}
              className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
            {!justification.trim() && justification !== '' && (
              <p className="mt-1 text-xs text-error">Justification obligatoire.</p>
            )}
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={handleClose}>
              Annuler
            </Button>
            <Button
              className={`flex-1 ${cfg.destructive ? 'bg-error hover:bg-red-600 text-white' : ''}`}
              variant={cfg.destructive ? 'destructive' : 'default'}
              disabled={!justification.trim() || loading}
              onClick={submit}
            >
              {loading && <Loader2 size={14} className="animate-spin mr-1" />}
              {cfg.confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
