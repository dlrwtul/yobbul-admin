import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { toast } from 'sonner'
import { Loader2, RotateCcw, Plus, Trash2, AlertTriangle } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { usePermissions } from '@/hooks/usePermissions'
import {
  ConfigApi,
  type PricingConfig,
  type AIConfig,
  type PeakHour,
  type ConfigType,
} from '@/api/config.api'

// ── Helpers ───────────────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 mt-5 first:mt-0">
      {children}
    </h3>
  )
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <label className="w-52 text-sm text-gray-600 flex-shrink-0">{label}</label>
      <div className="flex-1">{children}</div>
    </div>
  )
}

function NumberInput({
  value, onChange, min, max, step = 1, suffix,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        min={min}
        max={max}
        step={step}
        className="w-32 px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
      {suffix && <span className="text-sm text-gray-500">{suffix}</span>}
    </div>
  )
}

function SliderInput({
  value, onChange, min, max, step = 0.01, suffix,
}: {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
  suffix?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        min={min}
        max={max}
        step={step}
        className="flex-1 accent-primary"
      />
      <span className="w-16 text-sm font-mono text-right text-dark">
        {value}{suffix ?? ''}
      </span>
    </div>
  )
}

// ── Double-confirm dialog ─────────────────────────────────────────────────────

interface ConfirmSaveDialogProps {
  open:         boolean
  onOpenChange: (v: boolean) => void
  onConfirm:    () => void
  loading:      boolean
  title:        string
}

function ConfirmSaveDialog({ open, onOpenChange, onConfirm, loading, title }: ConfirmSaveDialogProps) {
  const [input, setInput] = useState('')
  const REQUIRED = 'CONFIRMER'

  // Reset on open
  useEffect(() => {
    if (open) setInput('')
  }, [open])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle size={20} className="text-orange-500 flex-shrink-0 mt-0.5" />
            <div>
              <Dialog.Title className="text-base font-semibold text-dark">
                {title}
              </Dialog.Title>
              <p className="text-sm text-gray-500 mt-1">
                Cette action modifie la configuration de production. Tapez{' '}
                <code className="bg-gray-100 px-1 rounded font-mono text-xs">{REQUIRED}</code>{' '}
                pour valider.
              </p>
            </div>
          </div>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={REQUIRED}
            className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono"
          />
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button
              className="flex-1"
              disabled={input !== REQUIRED || loading}
              onClick={onConfirm}
            >
              {loading && <Loader2 size={13} className="animate-spin" />}
              Enregistrer
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// ── Live price preview ────────────────────────────────────────────────────────

function PricePreview({ config }: { config: PricingConfig }) {
  const [distance, setDistance] = useState(5)
  const [hour,     setHour]     = useState(12)

  const isPeak = config.peakHours.some((ph) => {
    const [sh, sm] = ph.start.split(':').map(Number)
    const [eh, em] = ph.end.split(':').map(Number)
    const nowMins  = hour * 60
    const startMin = sh * 60 + sm
    const endMin   = eh * 60 + em
    return nowMins >= startMin && nowMins < endMin
  })
  const isNight = hour >= config.nightHourStart || hour < config.nightHourEnd

  const activeSurge = isPeak ? config.surgePeak : isNight ? config.surgeNight : 1

  const rawFare  = config.baseFare + config.costPerKm * distance + config.costPerMinute * (distance * 3)
  const surged   = rawFare * activeSurge
  const fare     = Math.max(surged, config.minimumFare)
  const platform = fare * (config.platformFeePercent / 100)
  const driver   = fare * (config.driverCommissionPercent / 100)

  return (
    <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3">
      <p className="text-xs font-semibold text-orange-700 uppercase tracking-wider">Aperçu tarifaire en temps réel</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Distance : {distance} km</label>
          <input
            type="range" min={1} max={20} value={distance}
            onChange={(e) => setDistance(+e.target.value)}
            className="w-full accent-primary"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Heure : {hour}h00</label>
          <input
            type="range" min={0} max={23} value={hour}
            onChange={(e) => setHour(+e.target.value)}
            className="w-full accent-primary"
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <div>
          <p className="text-xs text-gray-500">Tarif client</p>
          <p className="font-bold text-dark">{fare.toFixed(0)} FCFA</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Surge actif</p>
          <p className={`font-bold ${activeSurge > 1 ? 'text-orange-600' : 'text-gray-600'}`}>
            x{activeSurge.toFixed(2)} {isPeak ? '(heure de pointe)' : isNight ? '(nuit)' : '(normal)'}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Plateforme</p>
          <p className="font-bold text-dark">{platform.toFixed(0)} FCFA</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Livreur</p>
          <p className="font-bold text-dark">{driver.toFixed(0)} FCFA</p>
        </div>
      </div>
    </div>
  )
}

// ── Tarification tab ──────────────────────────────────────────────────────────

function TarificationTab() {
  const qc = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [form, setForm] = useState<PricingConfig | null>(null)

  const { data: remote, isLoading } = useQuery({
    queryKey: ['pricing-config'],
    queryFn:  () => ConfigApi.getPricing().then((r) => r.data),
  })

  // Sync form when remote loads (only once)
  useEffect(() => {
    if (remote && !form) setForm(remote)
  }, [remote, form])

  const mutation = useMutation({
    mutationFn: (data: PricingConfig) => ConfigApi.updatePricing(data).then((r) => r.data),
    onSuccess: () => {
      toast.success('Configuration tarifaire enregistrée.')
      qc.invalidateQueries({ queryKey: ['pricing-config'] })
      qc.invalidateQueries({ queryKey: ['config-history'] })
      setConfirmOpen(false)
    },
    onError: () => toast.error('Erreur lors de la sauvegarde.'),
  })

  function patchForm(partial: Partial<PricingConfig>) {
    setForm((f) => f ? { ...f, ...partial } : f)
  }
  function patchPeakHour(i: number, partial: Partial<PeakHour>) {
    if (!form) return
    const updated = form.peakHours.map((ph, idx) => idx === i ? { ...ph, ...partial } : ph)
    patchForm({ peakHours: updated })
  }
  function addPeakHour() {
    patchForm({ peakHours: [...(form?.peakHours ?? []), { start: '08:00', end: '09:00' }] })
  }
  function removePeakHour(i: number) {
    patchForm({ peakHours: form!.peakHours.filter((_, idx) => idx !== i) })
  }

  if (isLoading || !form) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PricePreview config={form} />

      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
        <SectionTitle>Tarifs de base</SectionTitle>
        <FieldRow label="Tarif de base (FCFA)">
          <NumberInput value={form.baseFare} onChange={(v) => patchForm({ baseFare: v })} min={0} suffix="FCFA" />
        </FieldRow>
        <FieldRow label="Coût par km (FCFA)">
          <NumberInput value={form.costPerKm} onChange={(v) => patchForm({ costPerKm: v })} min={0} step={0.5} suffix="FCFA/km" />
        </FieldRow>
        <FieldRow label="Coût par minute (FCFA)">
          <NumberInput value={form.costPerMinute} onChange={(v) => patchForm({ costPerMinute: v })} min={0} step={0.5} suffix="FCFA/min" />
        </FieldRow>
        <FieldRow label="Tarif minimum (FCFA)">
          <NumberInput value={form.minimumFare} onChange={(v) => patchForm({ minimumFare: v })} min={0} suffix="FCFA" />
        </FieldRow>

        <SectionTitle>Multiplicateurs de surge</SectionTitle>
        <FieldRow label="Surge heure de pointe">
          <SliderInput value={form.surgePeak} onChange={(v) => patchForm({ surgePeak: v })} min={1} max={3} step={0.05} suffix="x" />
        </FieldRow>
        <FieldRow label="Surge pluie">
          <SliderInput value={form.surgeRain} onChange={(v) => patchForm({ surgeRain: v })} min={1} max={3} step={0.05} suffix="x" />
        </FieldRow>
        <FieldRow label="Surge nuit">
          <SliderInput value={form.surgeNight} onChange={(v) => patchForm({ surgeNight: v })} min={1} max={3} step={0.05} suffix="x" />
        </FieldRow>

        <SectionTitle>Plage horaire nuit</SectionTitle>
        <FieldRow label="Heure début nuit">
          <NumberInput value={form.nightHourStart} onChange={(v) => patchForm({ nightHourStart: Math.min(23, Math.max(0, v)) })} min={0} max={23} suffix="h" />
        </FieldRow>
        <FieldRow label="Heure fin nuit">
          <NumberInput value={form.nightHourEnd} onChange={(v) => patchForm({ nightHourEnd: Math.min(23, Math.max(0, v)) })} min={0} max={23} suffix="h" />
        </FieldRow>

        <SectionTitle>Commissions & frais</SectionTitle>
        <FieldRow label="Commission plateforme">
          <SliderInput value={form.platformFeePercent} onChange={(v) => patchForm({ platformFeePercent: v })} min={0} max={50} step={0.5} suffix="%" />
        </FieldRow>
        <FieldRow label="Commission livreur">
          <SliderInput value={form.driverCommissionPercent} onChange={(v) => patchForm({ driverCommissionPercent: v })} min={0} max={100} step={0.5} suffix="%" />
        </FieldRow>
        <FieldRow label="Frais d'annulation">
          <NumberInput value={form.cancellationFee} onChange={(v) => patchForm({ cancellationFee: v })} min={0} suffix="FCFA" />
        </FieldRow>

        <SectionTitle>
          <span className="flex items-center justify-between">
            Heures de pointe
            <button
              onClick={addPeakHour}
              className="flex items-center gap-1 text-primary text-xs font-normal normal-case hover:underline"
            >
              <Plus size={12} /> Ajouter
            </button>
          </span>
        </SectionTitle>
        <div className="space-y-2">
          {form.peakHours.map((ph, i) => (
            <div key={i} className="flex items-center gap-3">
              <input
                type="time"
                value={ph.start}
                onChange={(e) => patchPeakHour(i, { start: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <span className="text-gray-400 text-sm">—</span>
              <input
                type="time"
                value={ph.end}
                onChange={(e) => patchPeakHour(i, { end: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <button
                onClick={() => removePeakHour(i)}
                className="text-gray-400 hover:text-red-500 transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {form.peakHours.length === 0 && (
            <p className="text-xs text-gray-400">Aucune heure de pointe définie.</p>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => setConfirmOpen(true)}>
          Enregistrer la tarification
        </Button>
      </div>

      <ConfirmSaveDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={() => mutation.mutate(form)}
        loading={mutation.isPending}
        title="Modifier la configuration tarifaire"
      />
    </div>
  )
}

// ── IA Config tab ─────────────────────────────────────────────────────────────

function AIConfigTab() {
  const qc = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [form, setForm] = useState<AIConfig | null>(null)

  const { data: remote, isLoading } = useQuery({
    queryKey: ['ai-config'],
    queryFn:  () => ConfigApi.getAIConfig().then((r) => r.data),
  })

  useEffect(() => {
    if (remote && !form) setForm(remote)
  }, [remote, form])

  const mutation = useMutation({
    mutationFn: (data: AIConfig) => ConfigApi.updateAIConfig(data).then((r) => r.data),
    onSuccess: () => {
      toast.success('Configuration IA enregistrée.')
      qc.invalidateQueries({ queryKey: ['ai-config'] })
      qc.invalidateQueries({ queryKey: ['config-history'] })
      setConfirmOpen(false)
    },
    onError: () => toast.error('Erreur lors de la sauvegarde.'),
  })

  function patchForm(partial: Partial<AIConfig>) {
    setForm((f) => f ? { ...f, ...partial } : f)
  }

  // Dispatch weights must sum to 1; recalibrate the 4th weight automatically
  function patchWeight(field: keyof AIConfig, v: number) {
    if (!form) return
    const others: (keyof AIConfig)[] = ['dispatchWeightRating', 'dispatchWeightDistance', 'dispatchWeightAcceptance', 'dispatchWeightSpeed']
    const remaining = others.filter((k) => k !== field)
    const clamped = Math.min(1, Math.max(0, v))
    const sumOthers = remaining.reduce((s, k) => s + (form[k] as number), 0)
    if (sumOthers + clamped > 1.001) return // block invalid input
    patchForm({ [field]: parseFloat(clamped.toFixed(2)) })
  }

  if (isLoading || !form) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    )
  }

  const weightSum = (
    form.dispatchWeightRating +
    form.dispatchWeightDistance +
    form.dispatchWeightAcceptance +
    form.dispatchWeightSpeed
  )
  const weightsOk = Math.abs(weightSum - 1) < 0.01

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
        <SectionTitle>Poids de dispatch (total = 1.00)</SectionTitle>
        {!weightsOk && (
          <div className="flex items-center gap-2 text-xs text-orange-600 bg-orange-50 rounded-lg px-3 py-2">
            <AlertTriangle size={13} />
            La somme des poids est {weightSum.toFixed(2)} — doit être égale à 1.00 avant d'enregistrer.
          </div>
        )}
        <FieldRow label="Note du livreur">
          <SliderInput
            value={form.dispatchWeightRating}
            onChange={(v) => patchWeight('dispatchWeightRating', v)}
            min={0} max={1} step={0.01}
          />
        </FieldRow>
        <FieldRow label="Distance">
          <SliderInput
            value={form.dispatchWeightDistance}
            onChange={(v) => patchWeight('dispatchWeightDistance', v)}
            min={0} max={1} step={0.01}
          />
        </FieldRow>
        <FieldRow label="Taux d'acceptation">
          <SliderInput
            value={form.dispatchWeightAcceptance}
            onChange={(v) => patchWeight('dispatchWeightAcceptance', v)}
            min={0} max={1} step={0.01}
          />
        </FieldRow>
        <FieldRow label="Vitesse">
          <SliderInput
            value={form.dispatchWeightSpeed}
            onChange={(v) => patchWeight('dispatchWeightSpeed', v)}
            min={0} max={1} step={0.01}
          />
        </FieldRow>
        <div className="text-xs text-gray-500 text-right">Somme : <strong className={weightsOk ? 'text-green-600' : 'text-orange-600'}>{weightSum.toFixed(2)}</strong></div>

        <SectionTitle>Seuils de fraude</SectionTitle>
        <FieldRow label="Seuil de signalement">
          <SliderInput
            value={form.fraudScoreThreshold}
            onChange={(v) => patchForm({ fraudScoreThreshold: Math.round(v) })}
            min={0} max={100} step={1}
            suffix=" / 100"
          />
        </FieldRow>
        <FieldRow label="Seuil de rejet auto">
          <SliderInput
            value={form.fraudAutoRejectThreshold}
            onChange={(v) => patchForm({ fraudAutoRejectThreshold: Math.round(v) })}
            min={0} max={100} step={1}
            suffix=" / 100"
          />
        </FieldRow>

        <SectionTitle>Délais & tolérances</SectionTitle>
        <FieldRow label="Timeout dispatch">
          <NumberInput
            value={form.dispatchTimeoutSeconds}
            onChange={(v) => patchForm({ dispatchTimeoutSeconds: v })}
            min={10} max={300} suffix="s"
          />
        </FieldRow>
        <FieldRow label="Tolérance ETA">
          <NumberInput
            value={form.etaToleranceMinutes}
            onChange={(v) => patchForm({ etaToleranceMinutes: v })}
            min={0} max={30} suffix="min"
          />
        </FieldRow>
        <FieldRow label="Facteur précision ETA">
          <SliderInput
            value={form.etaBaseAccuracyFactor}
            onChange={(v) => patchForm({ etaBaseAccuracyFactor: v })}
            min={0} max={1} step={0.01}
          />
        </FieldRow>
      </div>

      <div className="flex justify-end">
        <Button disabled={!weightsOk} onClick={() => setConfirmOpen(true)}>
          Enregistrer la config IA
        </Button>
      </div>

      <ConfirmSaveDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={() => mutation.mutate(form)}
        loading={mutation.isPending}
        title="Modifier la configuration IA"
      />
    </div>
  )
}

// ── History tab ───────────────────────────────────────────────────────────────

const CONFIG_TYPE_LABELS: Record<ConfigType, string> = {
  pricing: 'Tarification',
  ai:      'Config IA',
}

function RestoreDialog({
  open, onOpenChange, snapshotId, onConfirm, loading,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  snapshotId: string
  onConfirm: () => void
  loading: boolean
}) {
  const [input, setInput] = useState('')
  const REQUIRED = 'CONFIRMER'
  useEffect(() => { if (open) setInput('') }, [open])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle size={20} className="text-orange-500 flex-shrink-0 mt-0.5" />
            <div>
              <Dialog.Title className="text-base font-semibold text-dark">
                Restaurer ce snapshot
              </Dialog.Title>
              <p className="text-sm text-gray-500 mt-1">
                La configuration de production sera remplacée par ce snapshot. Tapez{' '}
                <code className="bg-gray-100 px-1 rounded font-mono text-xs">{REQUIRED}</code>{' '}
                pour valider.
              </p>
            </div>
          </div>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={REQUIRED}
            className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono"
          />
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button
              className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
              disabled={input !== REQUIRED || loading}
              onClick={onConfirm}
            >
              {loading && <Loader2 size={13} className="animate-spin" />}
              Restaurer
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function HistoryTab() {
  const qc = useQueryClient()
  const [restoreId, setRestoreId] = useState<string | null>(null)

  const { data: history = [], isLoading } = useQuery({
    queryKey: ['config-history'],
    queryFn:  () => ConfigApi.getHistory().then((r) => r.data),
  })

  const restoreMutation = useMutation({
    mutationFn: (id: string) => ConfigApi.restoreSnapshot(id),
    onSuccess: () => {
      toast.success('Snapshot restauré avec succès.')
      qc.invalidateQueries({ queryKey: ['pricing-config'] })
      qc.invalidateQueries({ queryKey: ['ai-config'] })
      qc.invalidateQueries({ queryKey: ['config-history'] })
      setRestoreId(null)
    },
    onError: () => toast.error('Erreur lors de la restauration.'),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {history.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-sm text-gray-400">
          Aucun historique de configuration disponible.
        </div>
      )}
      {history.slice(0, 10).map((snap) => (
        <div key={snap.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${snap.type === 'pricing' ? 'bg-blue-50 text-blue-600' : 'bg-violet-50 text-violet-600'}`}>
                {CONFIG_TYPE_LABELS[snap.type]}
              </span>
              <span className="text-xs text-gray-500">
                {format(parseISO(snap.savedAt), 'dd/MM/yyyy à HH:mm', { locale: fr })}
              </span>
              <span className="text-xs text-gray-400">par {snap.savedBy}</span>
            </div>
            {snap.note && (
              <p className="text-xs text-gray-600 italic">{snap.note}</p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="flex-shrink-0 gap-1.5"
            onClick={() => setRestoreId(snap.id)}
          >
            <RotateCcw size={12} />
            Restaurer
          </Button>
        </div>
      ))}

      {restoreId && (
        <RestoreDialog
          open={!!restoreId}
          onOpenChange={(v) => { if (!v) setRestoreId(null) }}
          snapshotId={restoreId}
          onConfirm={() => restoreMutation.mutate(restoreId)}
          loading={restoreMutation.isPending}
        />
      )}
    </div>
  )
}

// ── SettingsPage ──────────────────────────────────────────────────────────────

const TABS = [
  { id: 'tarification', label: 'Tarification' },
  { id: 'ia',           label: 'Configuration IA' },
  { id: 'historique',   label: 'Historique' },
] as const

type TabId = typeof TABS[number]['id']

export function SettingsPage() {
  const { role } = usePermissions()
  const [tab, setTab] = useState<TabId>('tarification')

  if (role !== 'super_admin') {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <AlertTriangle size={36} className="text-orange-400 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Accès réservé aux super administrateurs.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-dark">Paramètres</h1>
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

      {tab === 'tarification' && <TarificationTab />}
      {tab === 'ia'           && <AIConfigTab />}
      {tab === 'historique'   && <HistoryTab />}
    </div>
  )
}
