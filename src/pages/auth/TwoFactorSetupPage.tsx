import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'
import { Loader2, Download, ShieldCheck, Copy, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAdminAuth } from '@/hooks/useAdminAuth'

type Step = 'qr' | 'code1' | 'code2' | 'recovery'

export function TwoFactorSetupPage() {
  const navigate = useNavigate()
  const { getTotpSetupData, confirmTotpSetup } = useAdminAuth()

  const [step, setStep]             = useState<Step>('qr')
  const [qrDataUrl, setQrDataUrl]   = useState('')
  const [secret, setSecret]         = useState('')
  const [code1, setCode1]           = useState('')
  const [code2, setCode2]           = useState('')
  const [loading, setLoading]       = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [error, setError]           = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [copied, setCopied]         = useState(false)

  const code1Ref = useRef<HTMLInputElement>(null)
  const code2Ref = useRef<HTMLInputElement>(null)

  // ── Load QR on mount ──────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { secret: s, otpauthUri } = await getTotpSetupData()
        const dataUrl = await QRCode.toDataURL(otpauthUri, { width: 200, margin: 1 })
        if (!cancelled) {
          setSecret(s)
          setQrDataUrl(dataUrl)
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setError('Impossible de charger la configuration 2FA.')
          setLoading(false)
        }
      }
    }
    load()
    return () => { cancelled = true }
  }, [getTotpSetupData])

  // ── Focus management ──────────────────────────────────────────────────────

  useEffect(() => {
    if (step === 'code1') setTimeout(() => code1Ref.current?.focus(), 80)
    if (step === 'code2') setTimeout(() => code2Ref.current?.focus(), 80)
  }, [step])

  // ── Code input handlers ───────────────────────────────────────────────────

  function onCode1Change(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode1(val)
    if (val.length === 6) setStep('code2')
  }

  async function onCode2Change(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode2(val)
    if (val.length === 6) await submit(val)
  }

  async function submit(finalCode2: string) {
    setConfirming(true)
    setError('')
    try {
      const { recoveryCodes: codes } = await confirmTotpSetup(code1, finalCode2)
      setRecoveryCodes(codes)
      setStep('recovery')
    } catch {
      setError('Codes invalides. Assurez-vous d\'entrer deux codes TOTP consécutifs valides.')
      setCode1('')
      setCode2('')
      setStep('code1')
    } finally {
      setConfirming(false)
    }
  }

  // ── Recovery code download ────────────────────────────────────────────────

  function downloadCodes() {
    const content = [
      'Codes de récupération Yobbul Admin',
      '===================================',
      'Conservez ces codes dans un endroit sûr.',
      'Chaque code ne peut être utilisé qu\'une seule fois.',
      '',
      ...recoveryCodes,
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = 'yobbul-recovery-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function copySecret() {
    await navigator.clipboard.writeText(secret)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-dark flex items-center justify-center p-4">
      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-primary rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/30">
            <span className="text-white font-bold font-display text-3xl">Y</span>
          </div>
          <h1 className="text-2xl font-bold font-display text-white">Yobbul Admin</h1>
          <p className="text-sm text-gray-400 mt-1">Configuration de l'authentification à deux facteurs</p>
        </div>

        <div className="bg-navy rounded-xl shadow-xl p-8">

          {/* Error */}
          {error && (
            <div className="mb-5 p-3 bg-red-500/10 border border-red-500/30 rounded-md text-sm text-red-400">
              {error}
            </div>
          )}

          {/* ── QR step ── */}
          {(step === 'qr' || step === 'code1' || step === 'code2') && (
            <>
              <h2 className="text-lg font-semibold text-white mb-1">
                {step === 'qr' ? 'Scannez le QR code' : 'Confirmez avec deux codes'}
              </h2>
              <p className="text-sm text-gray-400 mb-6">
                {step === 'qr'
                  ? 'Utilisez Google Authenticator, Authy ou une application TOTP compatible.'
                  : 'Entrez deux codes TOTP consécutifs pour confirmer la configuration.'}
              </p>

              {/* Progress indicators */}
              <div className="flex items-center gap-2 mb-6">
                {(['qr', 'code1', 'code2'] as Step[]).map((s, i) => (
                  <div key={s} className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                      step === s
                        ? 'bg-primary text-white'
                        : (step === 'code2' && s === 'code1') || (step !== 'qr' && s === 'qr')
                          ? 'bg-success text-white'
                          : 'bg-white/10 text-gray-400'
                    }`}>
                      {(step === 'code2' && s === 'code1') || (step !== 'qr' && s === 'qr')
                        ? '✓'
                        : i + 1}
                    </div>
                    {i < 2 && <div className="w-8 h-px bg-white/10" />}
                  </div>
                ))}
              </div>

              {/* QR code */}
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 size={32} className="animate-spin text-primary" />
                </div>
              ) : (
                <>
                  <div className="flex justify-center mb-4">
                    <div className="bg-white p-3 rounded-lg">
                      <img src={qrDataUrl} alt="QR TOTP" width={180} height={180} />
                    </div>
                  </div>

                  {/* Secret key */}
                  <div className="mb-6">
                    <p className="text-xs text-gray-400 text-center mb-2">
                      Ou entrez la clé manuellement
                    </p>
                    <div className="flex items-center gap-2 bg-dark rounded-md px-3 py-2 border border-white/10">
                      <code className="flex-1 text-xs font-mono text-gray-300 break-all tracking-wider">
                        {secret}
                      </code>
                      <button
                        type="button"
                        onClick={copySecret}
                        className="text-gray-400 hover:text-white transition-colors flex-shrink-0"
                        aria-label="Copier la clé"
                      >
                        {copied ? <CheckCheck size={14} className="text-success" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Code inputs */}
              {!loading && (
                <>
                  {step === 'qr' && (
                    <Button
                      onClick={() => setStep('code1')}
                      className="w-full bg-primary hover:bg-primary-light text-white font-semibold"
                    >
                      J'ai scanné le code
                    </Button>
                  )}

                  {step === 'code1' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2 text-center">
                        Premier code TOTP
                      </label>
                      <input
                        ref={code1Ref}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={code1}
                        onChange={onCode1Change}
                        placeholder="000000"
                        className="w-full text-center font-mono text-3xl tracking-[0.6em] px-4 py-4 bg-dark border border-white/10 rounded-md text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                      />
                      <p className="text-xs text-gray-500 text-center mt-2">
                        Passera automatiquement au deuxième code
                      </p>
                    </div>
                  )}

                  {step === 'code2' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2 text-center">
                        Deuxième code TOTP (code suivant)
                      </label>
                      <input
                        ref={code2Ref}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={code2}
                        onChange={onCode2Change}
                        placeholder="000000"
                        disabled={confirming}
                        className="w-full text-center font-mono text-3xl tracking-[0.6em] px-4 py-4 bg-dark border border-white/10 rounded-md text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors disabled:opacity-50"
                      />
                      {confirming && (
                        <div className="flex justify-center mt-3">
                          <Loader2 size={18} className="animate-spin text-primary" />
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* ── Recovery codes step ── */}
          {step === 'recovery' && (
            <>
              <div className="flex justify-center mb-4">
                <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-success" />
                </div>
              </div>

              <h2 className="text-lg font-semibold text-white mb-1 text-center">
                2FA activée avec succès
              </h2>
              <p className="text-sm text-gray-400 mb-5 text-center">
                Sauvegardez ces codes de récupération. Ils ne seront plus affichés.
              </p>

              <div className="bg-dark rounded-lg p-4 border border-white/10 mb-5">
                <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                  {recoveryCodes.map((code) => (
                    <code key={code} className="font-mono text-sm text-gray-200 tracking-wider">
                      {code}
                    </code>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <Button
                  onClick={downloadCodes}
                  variant="outline"
                  className="w-full border-white/20 text-gray-300 hover:bg-white/5 hover:text-white"
                >
                  <Download size={16} className="mr-2" />
                  Télécharger les codes (.txt)
                </Button>

                <Button
                  onClick={() => navigate('/', { replace: true })}
                  className="w-full bg-primary hover:bg-primary-light text-white font-semibold"
                >
                  Continuer vers le tableau de bord
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
