import { useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Eye, EyeOff, CheckCircle2, XCircle, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adminClient } from '@/api/client'

const schema = z
  .object({
    password: z
      .string()
      .min(8, 'Au moins 8 caractères')
      .regex(/[A-Z]/, 'Une majuscule requise')
      .regex(/[0-9]/, 'Un chiffre requis')
      .regex(/[^A-Za-z0-9]/, 'Un caractère spécial requis'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirm'],
  })

type Form = z.infer<typeof schema>

interface Props {
  mode: 'set' | 'reset'
}

const RULES: Array<{ label: string; test: (p: string) => boolean }> = [
  { label: '8 caractères minimum', test: (p) => p.length >= 8 },
  { label: 'Une lettre majuscule',  test: (p) => /[A-Z]/.test(p) },
  { label: 'Un chiffre',            test: (p) => /[0-9]/.test(p) },
  { label: 'Un caractère spécial',  test: (p) => /[^A-Za-z0-9]/.test(p) },
]

export function SetPasswordPage({ mode }: Props) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''

  const [showPwd, setShowPwd]         = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [done, setDone]               = useState(false)
  const [apiError, setApiError]       = useState('')

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) })

  const pwd      = watch('password', '')
  const endpoint = mode === 'set' ? '/admin/auth/set-password' : '/admin/auth/reset-password'

  async function onSubmit(data: Form) {
    setApiError('')
    try {
      await adminClient.post(endpoint, { token, password: data.password })
      setDone(true)
    } catch (err: unknown) {
      const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code
      if (code === 'invalid_or_expired_token') {
        setApiError('Ce lien est invalide ou a expiré. Demandez un nouveau lien.')
      } else {
        setApiError('Une erreur est survenue. Veuillez réessayer.')
      }
    }
  }

  const title    = mode === 'set' ? 'Créer votre mot de passe' : 'Nouveau mot de passe'
  const subtitle = mode === 'set'
    ? 'Choisissez un mot de passe fort pour votre compte.'
    : 'Choisissez un nouveau mot de passe pour votre compte.'

  if (!token) {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-navy rounded-xl shadow-xl p-8 text-center">
          <div className="w-14 h-14 bg-error/10 rounded-full flex items-center justify-center mx-auto mb-5">
            <XCircle className="w-7 h-7 text-error" />
          </div>
          <h2 className="text-lg font-semibold text-white mb-2">Lien invalide</h2>
          <p className="text-sm text-gray-400 mb-6">Ce lien est manquant ou corrompu.</p>
          <Link to="/auth/login">
            <Button variant="outline" className="w-full border-white/10 text-gray-300 hover:bg-white/5 hover:text-white">
              Retour à la connexion
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  if (done) {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-navy rounded-xl shadow-xl p-8 text-center">
          <div className="w-14 h-14 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-7 h-7 text-success" />
          </div>
          <h2 className="text-lg font-semibold text-white mb-2">
            {mode === 'set' ? 'Mot de passe créé' : 'Mot de passe réinitialisé'}
          </h2>
          <p className="text-sm text-gray-400 leading-relaxed mb-6">
            Votre mot de passe a bien été {mode === 'set' ? 'créé' : 'réinitialisé'}.<br />
            Vous pouvez maintenant vous connecter.
          </p>
          <Button
            className="w-full bg-primary hover:bg-primary-light text-white font-semibold"
            onClick={() => navigate('/auth/login')}
          >
            Se connecter
          </Button>
        </div>
      </div>
    )
  }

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

        <div className="bg-navy rounded-xl shadow-xl p-8">

          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <Lock className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white leading-none">{title}</h2>
              <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
            </div>
          </div>

          {apiError && (
            <div className="mb-5 p-3 bg-red-500/10 border border-red-500/30 rounded-md text-sm text-red-400">
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-1">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  autoFocus
                  {...register('password')}
                  placeholder="Minimum 8 caractères"
                  className="w-full pr-10 pl-3 py-2 bg-dark border border-white/10 rounded-md text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  tabIndex={-1}
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-error">{errors.password.message}</p>
              )}

              {pwd.length > 0 && (
                <ul className="mt-2.5 space-y-1.5">
                  {RULES.map((r) => (
                    <li key={r.label} className="flex items-center gap-2 text-xs">
                      {r.test(pwd)
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
                        : <div className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" />
                      }
                      <span className={r.test(pwd) ? 'text-success' : 'text-gray-500'}>
                        {r.label}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Confirm */}
            <div>
              <label htmlFor="confirm" className="block text-sm font-medium text-gray-300 mb-1">
                Confirmer le mot de passe
              </label>
              <div className="relative">
                <input
                  id="confirm"
                  type={showConfirm ? 'text' : 'password'}
                  {...register('confirm')}
                  placeholder="Répétez le mot de passe"
                  className="w-full pr-10 pl-3 py-2 bg-dark border border-white/10 rounded-md text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.confirm && (
                <p className="mt-1 text-xs text-error">{errors.confirm.message}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-primary hover:bg-primary-light text-white font-semibold mt-2"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {mode === 'set' ? 'Créer mon mot de passe' : 'Réinitialiser le mot de passe'}
            </Button>

          </form>
        </div>

      </div>
    </div>
  )
}
