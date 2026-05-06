import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, ShieldCheck, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAdminAuth } from '@/hooks/useAdminAuth'

// ── Schemas ───────────────────────────────────────────────────────────────────

const credSchema = z.object({
  email:    z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
})
type CredForm = z.infer<typeof credSchema>

// ── Error message mapping ─────────────────────────────────────────────────────

function resolveError(err: unknown): string {
  const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code
  switch (code) {
    case 'invalid_credentials': return 'Email ou mot de passe incorrect.'
    case 'invalid_totp':        return 'Code invalide. Vérifiez votre application d\'authentification.'
    case 'account_locked':      return 'Compte verrouillé — trop de tentatives. Contactez un administrateur.'
    default:                    return 'Une erreur est survenue. Veuillez réessayer.'
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

type Step = 'credentials' | 'totp'

export function LoginPage() {
  const navigate = useNavigate()
  const { login, verifyTotp } = useAdminAuth()

  const [step, setStep]   = useState<Step>('credentials')
  const [error, setError] = useState('')

  // TOTP state
  const [totpCode, setTotpCode]       = useState('')
  const [totpLoading, setTotpLoading] = useState(false)
  const totpRef = useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CredForm>({ resolver: zodResolver(credSchema) })

  // Focus TOTP input when transitioning to that step
  useEffect(() => {
    if (step === 'totp') setTimeout(() => totpRef.current?.focus(), 80)
  }, [step])

  // ── Step 1: credentials ───────────────────────────────────────────────────

  async function onCredentials(data: CredForm) {
    setError('')
    try {
      const res = await login(data.email, data.password)
      if (res.needsTotpSetup) {
        navigate('/auth/setup', { replace: true })
      } else {
        setStep('totp')
      }
    } catch (err) {
      setError(resolveError(err))
    }
  }

  // ── Step 2: TOTP ──────────────────────────────────────────────────────────

  async function submitTotp(code: string) {
    if (code.length !== 6) return
    setTotpLoading(true)
    setError('')
    try {
      await verifyTotp(code)
      navigate('/', { replace: true })
    } catch (err) {
      setError(resolveError(err))
      setTotpCode('')
    } finally {
      setTotpLoading(false)
    }
  }

  function onTotpChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6)
    setTotpCode(val)
    if (val.length === 6) submitTotp(val)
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
          <p className="text-sm text-gray-400 mt-1">Espace de contrôle opérationnel</p>
        </div>

        {/* Card */}
        <div className="bg-navy rounded-xl shadow-xl p-8">

          {/* Error banner */}
          {error && (
            <div className="mb-5 p-3 bg-red-500/10 border border-red-500/30 rounded-md text-sm text-red-400">
              {error}
            </div>
          )}

          {/* ── Step 1: credentials ── */}
          {step === 'credentials' && (
            <>
              <h2 className="text-lg font-semibold text-white mb-6">Connexion</h2>

              <form onSubmit={handleSubmit(onCredentials)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Email
                  </label>
                  <input
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    placeholder="admin@yobbul.sn"
                    className="w-full px-3 py-2 bg-dark border border-white/10 rounded-md text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-error">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Mot de passe
                  </label>
                  <input
                    {...register('password')}
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="w-full px-3 py-2 bg-dark border border-white/10 rounded-md text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                  />
                  {errors.password && (
                    <p className="mt-1 text-xs text-error">{errors.password.message}</p>
                  )}
                  <div className="text-right mt-1">
                    <Link to="/auth/forgot-password" className="text-xs text-gray-400 hover:text-primary transition-colors">
                      Mot de passe oublié ?
                    </Link>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary-light text-white font-semibold mt-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? <Loader2 size={16} className="animate-spin mr-2" />
                    : null}
                  Se connecter
                </Button>
              </form>
            </>
          )}

          {/* ── Step 2: TOTP ── */}
          {step === 'totp' && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <button
                  type="button"
                  onClick={() => { setStep('credentials'); setError(''); setTotpCode('') }}
                  className="text-gray-400 hover:text-white transition-colors"
                  aria-label="Retour"
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <h2 className="text-lg font-semibold text-white leading-none">
                    Vérification 2FA
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Entrez le code à 6 chiffres de votre application TOTP
                  </p>
                </div>
              </div>

              <div className="flex justify-center mb-6">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-primary" />
                </div>
              </div>

              <input
                ref={totpRef}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={onTotpChange}
                placeholder="000000"
                disabled={totpLoading}
                className="w-full text-center font-mono text-3xl tracking-[0.6em] px-4 py-4 bg-dark border border-white/10 rounded-md text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors disabled:opacity-50"
              />

              {totpLoading && (
                <div className="flex justify-center mt-4">
                  <Loader2 size={20} className="animate-spin text-primary" />
                </div>
              )}

              <p className="text-xs text-gray-500 text-center mt-4">
                Le code se valide automatiquement à 6 chiffres
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
