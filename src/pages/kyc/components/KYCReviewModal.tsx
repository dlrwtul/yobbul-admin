import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { X, ZoomIn, ZoomOut, RotateCw, Check, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Button } from '@/components/ui/button'
import { DriversApi, type KYCEntry, type KYCRejectReason, type DocType } from '@/api/drivers.api'

// ── Constants ─────────────────────────────────────────────────────────────────

const DOC_LABELS: Record<DocType, string> = {
  cni_front:       'CNI Recto',
  cni_back:        'CNI Verso',
  insurance:       'Assurance',
  criminal_record: 'Casier judiciaire',
}

const REJECT_REASONS: { value: KYCRejectReason; label: string }[] = [
  { value: 'document_blurry',   label: 'Document illisible / flou' },
  { value: 'document_expired',  label: 'Document expiré' },
  { value: 'document_mismatch', label: 'Informations non concordantes' },
  { value: 'selfie_mismatch',   label: 'Photo ne correspond pas' },
  { value: 'fake_document',     label: 'Document suspect / falsifié' },
  { value: 'other',             label: 'Autre' },
]

const ZOOM_LEVELS = [1, 1.5, 2, 3]

// ── Document viewer ───────────────────────────────────────────────────────────

function DocViewer({ src, label }: { src: string; label: string }) {
  const [zoomIdx,   setZoomIdx]   = useState(0)
  const [rotation,  setRotation]  = useState(0)

  const zoom = ZOOM_LEVELS[zoomIdx]

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>

      {/* Toolbar */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
          disabled={zoomIdx === 0}
          className="p-1 rounded hover:bg-gray-100 disabled:opacity-40 transition-colors"
          aria-label="Dézoomer"
        >
          <ZoomOut size={14} />
        </button>
        <span className="text-xs text-gray-500 w-10 text-center">{zoom}×</span>
        <button
          onClick={() => setZoomIdx((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))}
          disabled={zoomIdx === ZOOM_LEVELS.length - 1}
          className="p-1 rounded hover:bg-gray-100 disabled:opacity-40 transition-colors"
          aria-label="Zoomer"
        >
          <ZoomIn size={14} />
        </button>
        <button
          onClick={() => setRotation((r) => (r + 90) % 360)}
          className="p-1 rounded hover:bg-gray-100 transition-colors"
          aria-label="Pivoter"
        >
          <RotateCw size={14} />
        </button>
      </div>

      {/* Image container */}
      <div className="h-52 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center">
        <img
          src={src}
          alt={label}
          style={{
            transform: `rotate(${rotation}deg) scale(${zoom})`,
            transition: 'transform 0.2s ease',
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
          }}
        />
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

type Step = 'review' | 'reject-reason' | 'confirm-approve' | 'confirm-reject'

interface KYCReviewModalProps {
  entry:   KYCEntry
  onClose: () => void
}

export function KYCReviewModal({ entry, onClose }: KYCReviewModalProps) {
  const qc = useQueryClient()

  const [step,         setStep]         = useState<Step>('review')
  const [rejectReason, setRejectReason] = useState<KYCRejectReason>('document_blurry')
  const [rejectNote,   setRejectNote]   = useState('')
  const [loading,      setLoading]      = useState(false)

  // Pick the CNI documents for comparison with selfie
  const cniFront = entry.documents.find((d) => d.type === 'cni_front')
  const otherDocs = entry.documents.filter((d) => d.type !== 'cni_front')

  async function approve() {
    setLoading(true)
    try {
      await DriversApi.approveKyc(entry.id)
      qc.invalidateQueries({ queryKey: ['kyc-queue'] })
      toast.success(`KYC de ${entry.driverName} approuvé. Le livreur a été notifié.`)
      onClose()
    } catch {
      toast.error('Erreur lors de l\'approbation.')
    } finally {
      setLoading(false)
    }
  }

  async function reject() {
    setLoading(true)
    try {
      await DriversApi.rejectKyc(entry.id, rejectReason, rejectNote)
      qc.invalidateQueries({ queryKey: ['kyc-queue'] })
      toast.success(`KYC de ${entry.driverName} rejeté. Le livreur a été notifié.`)
      onClose()
    } catch {
      toast.error('Erreur lors du rejet.')
    } finally {
      setLoading(false)
    }
  }

  // Freeze the modal when already processed
  const readOnly = entry.status !== 'pending'

  return (
    <Dialog.Root open onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col"
          aria-describedby={undefined}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
            <div>
              <Dialog.Title className="text-lg font-bold font-display text-dark">
                Dossier KYC — {entry.driverName}
              </Dialog.Title>
              <p className="text-xs text-gray-500 mt-0.5">
                Soumis le {format(new Date(entry.submittedAt), 'dd MMMM yyyy à HH:mm', { locale: fr })}
                {' · '}
                <span className={entry.aiScore >= 90 ? 'text-success font-semibold' : entry.aiScore >= 70 ? 'text-warning font-semibold' : 'text-error font-semibold'}>
                  IA : {entry.aiScore}% confiance {entry.aiConfident ? '✓' : '⚠'}
                </span>
              </p>
            </div>
            <Dialog.Close asChild>
              <button className="text-gray-400 hover:text-dark p-1 rounded"><X size={18} /></button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">

            {/* ── Top section: selfie vs CNI comparison ── */}
            {(entry.selfieUrl || cniFront) && (
              <div>
                <p className="text-sm font-semibold text-dark mb-3">Comparaison selfie / CNI</p>
                <div className="grid grid-cols-2 gap-4">
                  {entry.selfieUrl && (
                    <DocViewer src={entry.selfieUrl} label="Selfie" />
                  )}
                  {cniFront && (
                    <DocViewer src={cniFront.url} label="CNI Recto" />
                  )}
                </div>
              </div>
            )}

            {/* ── Other documents ── */}
            {otherDocs.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-dark mb-3">Autres documents</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {otherDocs.map((doc) => (
                    <DocViewer
                      key={doc.type}
                      src={doc.url}
                      label={DOC_LABELS[doc.type]}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ── OCR data ── */}
            {entry.ocrData && (
              <div>
                <p className="text-sm font-semibold text-dark mb-3">Données OCR extraites</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {entry.ocrData.name && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Nom</p>
                      <p className="text-sm font-medium text-dark">{entry.ocrData.name}</p>
                    </div>
                  )}
                  {entry.ocrData.dateOfBirth && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Date de naissance</p>
                      <p className="text-sm font-medium text-dark">{entry.ocrData.dateOfBirth}</p>
                    </div>
                  )}
                  {entry.ocrData.idNumber && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-400 mb-0.5">N° CNI</p>
                      <p className="text-sm font-mono font-medium text-dark">{entry.ocrData.idNumber}</p>
                    </div>
                  )}
                  {entry.ocrData.nationality && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Nationalité</p>
                      <p className="text-sm font-medium text-dark">{entry.ocrData.nationality}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── Reject reason form (step: reject-reason) ── */}
            {step === 'reject-reason' && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-4">
                <p className="text-sm font-semibold text-error">Motif de rejet</p>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Motif principal</label>
                  <select
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value as KYCRejectReason)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-error/30"
                  >
                    {REJECT_REASONS.map(({ value, label }) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Commentaire <span className="text-gray-400 font-normal">(optionnel)</span>
                  </label>
                  <textarea
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Précisez le problème pour aider le livreur à re-soumettre…"
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-error/30"
                  />
                </div>

                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setStep('review')}>
                    Retour
                  </Button>
                  <Button
                    className="flex-1 bg-error hover:bg-red-600 text-white"
                    onClick={() => setStep('confirm-reject')}
                  >
                    Confirmer le rejet
                  </Button>
                </div>
              </div>
            )}

            {/* ── Confirm approve ── */}
            {step === 'confirm-approve' && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-5">
                <p className="text-sm font-semibold text-success mb-2">Confirmer l'approbation</p>
                <p className="text-sm text-gray-600 mb-4">
                  Approuver le dossier KYC de <strong>{entry.driverName}</strong> ?
                  Le livreur recevra une notification et pourra commencer à livrer.
                </p>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setStep('review')}>
                    Retour
                  </Button>
                  <Button
                    className="flex-1 bg-success hover:bg-green-600 text-white"
                    disabled={loading}
                    onClick={approve}
                  >
                    {loading && <Loader2 size={14} className="animate-spin mr-1" />}
                    <Check size={14} className="mr-1" />
                    Approuver définitivement
                  </Button>
                </div>
              </div>
            )}

            {/* ── Confirm reject ── */}
            {step === 'confirm-reject' && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-5">
                <p className="text-sm font-semibold text-error mb-2">Confirmer le rejet</p>
                <p className="text-sm text-gray-600 mb-1">
                  Rejeter le dossier de <strong>{entry.driverName}</strong> ?
                </p>
                <p className="text-sm text-gray-500 mb-4">
                  Motif : <strong>{REJECT_REASONS.find((r) => r.value === rejectReason)?.label}</strong>
                  {rejectNote && ` — "${rejectNote}"`}
                </p>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setStep('reject-reason')}>
                    Retour
                  </Button>
                  <Button
                    className="flex-1 bg-error hover:bg-red-600 text-white"
                    disabled={loading}
                    onClick={reject}
                  >
                    {loading && <Loader2 size={14} className="animate-spin mr-1" />}
                    Rejeter définitivement
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Footer action buttons (only in review step, not read-only) */}
          {step === 'review' && !readOnly && (
            <div className="px-6 py-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
              <Button
                className="flex-1 bg-error hover:bg-red-600 text-white"
                onClick={() => setStep('reject-reason')}
              >
                <X size={14} className="mr-1" />
                Rejeter
              </Button>
              <Button
                className="flex-1 bg-success hover:bg-green-600 text-white"
                onClick={() => setStep('confirm-approve')}
              >
                <Check size={14} className="mr-1" />
                Approuver
              </Button>
            </div>
          )}

          {readOnly && (
            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 rounded-b-xl flex-shrink-0">
              <p className="text-xs text-gray-400 text-center">
                Ce dossier a déjà été traité ({entry.status === 'approved' ? 'Approuvé' : 'Rejeté'}).
              </p>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
