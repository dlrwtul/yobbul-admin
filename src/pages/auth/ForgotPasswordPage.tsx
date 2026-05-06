import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adminClient } from '@/api/client'

const schema = z.object({
  email: z.string().email('Adresse email invalide'),
})
type Form = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) })

  async function onSubmit(data: Form) {
    setError('')
    try {
      await adminClient.post('/admin/auth/forgot-password', { email: data.email })
      setEmail(data.email)
      setSent(true)
    } catch {
      setError('Une erreur est survenue. Veuillez réessayer.')
    }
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
          {error && (
            <div className="mb-5 p-3 bg-red-500/10 border border-red-500/30 rounded-md text-sm text-red-400">
              {error}
            </div>
          )}
          {sent ? (
            <div className="text-center">
              <div className="w-14 h-14 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 className="w-7 h-7 text-success" />
              </div>
              <h2 className="text-lg font-semibold text-white mb-2">Email envoyé</h2>
              <p className="text-sm text-gray-400 leading-relaxed mb-2">
                Si un compte existe pour <span className="text-white font-medium">{email}</span>,
                vous recevrez un lien valable <span className="text-white">1 heure</span>.
              </p>
              <p className="text-xs text-gray-500 mb-6">Vérifiez aussi votre dossier spam.</p>
              <Link to="/auth/login">
                <Button variant="outline" className="w-full border-white/10 text-gray-300 hover:bg-white/5 hover:text-white">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Retour à la connexion
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-6">
                <Link to="/auth/login" className="text-gray-400 hover:text-white transition-colors">
                  <ArrowLeft size={18} />
                </Link>
                <div>
                  <h2 className="text-lg font-semibold text-white leading-none">Mot de passe oublié</h2>
                  <p className="text-xs text-gray-400 mt-0.5">Nous vous enverrons un lien de réinitialisation</p>
                </div>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1">
                    Adresse email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      autoFocus
                      {...register('email')}
                      placeholder="admin@yobbul.sn"
                      className="w-full pl-10 pr-4 py-2 bg-dark border border-white/10 rounded-md text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-xs text-error">{errors.email.message}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-primary hover:bg-primary-light text-white font-semibold mt-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Envoyer le lien
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
