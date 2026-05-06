import { useRef, useState, useEffect } from 'react'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Send, Sparkles, Loader2, Lock, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { TicketsApi, type TicketMessage, type TicketDetail } from '@/api/tickets.api'

// ── Macros ────────────────────────────────────────────────────────────────────

const MACROS = [
  {
    id: 1,
    name: 'Accusé de réception',
    text: 'Bonjour, nous avons bien reçu votre demande. Un agent va l\'examiner dans les plus brefs délais. Merci de votre patience.',
  },
  {
    id: 2,
    name: 'Enquête en cours',
    text: 'Suite à vérification de votre dossier, notre équipe est en train d\'examiner votre situation. Nous vous tiendrons informé de l\'avancement.',
  },
  {
    id: 3,
    name: 'Remboursement initié',
    text: 'Votre remboursement a bien été initié. Le montant sera crédité sur votre compte sous 24 à 48 heures selon votre opérateur de paiement.',
  },
  {
    id: 4,
    name: 'Escalade équipe spécialisée',
    text: 'Nous escaladons votre dossier à notre équipe spécialisée afin de vous apporter une résolution rapide et adaptée à votre situation.',
  },
  {
    id: 5,
    name: 'Clôture avec satisfaction',
    text: 'Votre problème a été résolu. Nous espérons que cette solution vous convient. N\'hésitez pas à nous recontacter si vous avez d\'autres questions.',
  },
  {
    id: 6,
    name: 'Information manquante',
    text: 'Pour traiter votre demande dans les meilleures conditions, pourriez-vous nous fournir des informations complémentaires concernant votre situation ?',
  },
]

// ── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({ msg }: { msg: TicketMessage }) {
  const isAgent    = msg.senderType === 'agent' || msg.senderType === 'bot'
  const isInternal = msg.internal

  if (isInternal) {
    return (
      <div className="flex justify-start">
        <div className="max-w-[75%]">
          <div className="flex items-center gap-1.5 mb-1">
            <Lock size={10} className="text-amber-600" />
            <span className="text-[11px] font-semibold text-amber-600">Note interne</span>
            <span className="text-[11px] text-gray-400">· {msg.senderName}</span>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl rounded-tl-sm px-4 py-2.5">
            <p className="text-sm text-amber-900 whitespace-pre-wrap">{msg.body}</p>
          </div>
          <p className="text-[11px] text-gray-400 mt-1">
            {format(new Date(msg.createdAt), 'dd/MM à HH:mm', { locale: fr })}
          </p>
        </div>
      </div>
    )
  }

  if (isAgent) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%]">
          <div className="flex items-center justify-end gap-1.5 mb-1">
            <span className="text-[11px] text-gray-400">{msg.senderName}</span>
          </div>
          <div className="bg-primary text-white rounded-xl rounded-tr-sm px-4 py-2.5">
            <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
          </div>
          <p className="text-[11px] text-gray-400 mt-1 text-right">
            {format(new Date(msg.createdAt), 'dd/MM à HH:mm', { locale: fr })}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start">
      <div className="max-w-[75%]">
        <div className="flex items-center gap-1.5 mb-1">
          <span className="text-[11px] text-gray-400">{msg.senderName}</span>
          <span className="text-[11px] text-gray-300">·</span>
          <span className="text-[11px] text-gray-400 capitalize">{msg.senderType}</span>
        </div>
        <div className="bg-gray-100 rounded-xl rounded-tl-sm px-4 py-2.5">
          <p className="text-sm text-dark whitespace-pre-wrap">{msg.body}</p>
        </div>
        <p className="text-[11px] text-gray-400 mt-1">
          {format(new Date(msg.createdAt), 'dd/MM à HH:mm', { locale: fr })}
        </p>
      </div>
    </div>
  )
}

// ── AI Suggestions panel ──────────────────────────────────────────────────────

function AISuggestionsPanel({
  ticket,
  onInsert,
}: {
  ticket: TicketDetail
  onInsert: (text: string) => void
}) {
  const [loading,     setLoading]     = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [fetched,     setFetched]     = useState(false)

  async function fetch() {
    setLoading(true)
    try {
      const firstMessage = ticket.messages.find(
        (m) => m.senderType === 'client' || m.senderType === 'driver'
      )
      const { data } = await TicketsApi.aiSuggestions({
        ticket_subject: ticket.subject,
        ticket_body:    firstMessage?.body ?? '',
        order_context:  ticket.linkedOrder
          ? `Commande ${ticket.linkedOrder.id.slice(0, 8)} · ${ticket.linkedOrder.status} · ${ticket.linkedOrder.amount} FCFA`
          : null,
        client_history: `${ticket.sender.totalTickets} ticket(s) précédent(s)`,
      })
      setSuggestions(data.suggestions)
      setFetched(true)
    } catch {
      toast.error('Impossible de générer des suggestions.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      {!fetched ? (
        <button
          type="button"
          onClick={fetch}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs font-medium text-violet-600 hover:text-violet-800 transition-colors disabled:opacity-50"
        >
          {loading
            ? <Loader2 size={13} className="animate-spin" />
            : <Sparkles size={13} />
          }
          {loading ? 'Génération en cours…' : 'Suggestions IA'}
        </button>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Sparkles size={12} className="text-violet-500" />
            <span className="text-xs font-semibold text-violet-600">3 suggestions</span>
            <button
              type="button"
              onClick={() => { setSuggestions([]); setFetched(false) }}
              className="text-[11px] text-gray-400 hover:text-gray-600 ml-1"
            >
              Réinitialiser
            </button>
          </div>
          {suggestions.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onInsert(s)}
              className="w-full text-left text-xs bg-violet-50 border border-violet-200 hover:bg-violet-100 rounded-lg px-3 py-2 text-violet-900 transition-colors line-clamp-2"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Reply editor ──────────────────────────────────────────────────────────────

interface ReplyEditorProps {
  ticket: TicketDetail
}

function ReplyEditor({ ticket }: ReplyEditorProps) {
  const qc = useQueryClient()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [tab,         setTab]         = useState<'reply' | 'internal'>('reply')
  const [body,        setBody]        = useState('')
  const [sending,     setSending]     = useState(false)
  const [macroOpen,   setMacroOpen]   = useState(false)
  const macroRef = useRef<HTMLDivElement>(null)

  // Close macro dropdown on outside click
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (macroRef.current && !macroRef.current.contains(e.target as Node)) setMacroOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  function insertText(text: string) {
    setBody(text)
    setTimeout(() => textareaRef.current?.focus(), 0)
  }

  async function send() {
    if (!body.trim()) return
    setSending(true)
    try {
      await TicketsApi.reply(ticket.id, body, tab === 'internal')
      qc.invalidateQueries({ queryKey: ['ticket', ticket.id] })
      setBody('')
      toast.success(tab === 'internal' ? 'Note interne ajoutée.' : 'Réponse envoyée.')
    } catch {
      toast.error('Erreur lors de l\'envoi.')
    } finally {
      setSending(false)
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send()
  }

  return (
    <div className="border-t border-gray-100 p-4 space-y-3 bg-white">
      {/* Tab toggle */}
      <div className="flex gap-1 border-b border-gray-100 -mx-4 px-4">
        {(['reply', 'internal'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-dark'
            }`}
          >
            {t === 'internal' && <Lock size={11} />}
            {t === 'reply' ? 'Réponse client' : 'Note interne'}
          </button>
        ))}
      </div>

      {/* Toolbar: macros + AI */}
      <div className="flex items-center gap-4">
        {/* Macros dropdown */}
        <div ref={macroRef} className="relative">
          <button
            type="button"
            onClick={() => setMacroOpen((v) => !v)}
            className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-dark transition-colors"
          >
            Macros
            <ChevronDown size={12} />
          </button>
          {macroOpen && (
            <div className="absolute bottom-full left-0 mb-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-20 w-64">
              {MACROS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { insertText(m.text); setMacroOpen(false) }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 text-dark"
                >
                  <p className="font-medium text-xs">{m.name}</p>
                  <p className="text-[11px] text-gray-400 truncate mt-0.5">{m.text.slice(0, 60)}…</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <AISuggestionsPanel ticket={ticket} onInsert={insertText} />
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={tab === 'reply' ? 'Votre réponse au client… (Ctrl+Entrée pour envoyer)' : 'Note interne (non visible par le client)…'}
        rows={4}
        className={`w-full px-3 py-2.5 border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
          tab === 'internal'
            ? 'bg-amber-50 border-amber-200 placeholder-amber-400'
            : 'bg-white border-gray-200'
        }`}
      />

      {/* Send */}
      <div className="flex justify-end">
        <Button
          onClick={send}
          disabled={!body.trim() || sending}
          className="gap-2 bg-primary hover:bg-primary-light"
          size="sm"
        >
          {sending
            ? <Loader2 size={14} className="animate-spin" />
            : <Send size={14} />
          }
          {tab === 'reply' ? 'Envoyer la réponse' : 'Ajouter la note'}
        </Button>
      </div>
    </div>
  )
}

// ── ConversationPanel ─────────────────────────────────────────────────────────

interface ConversationPanelProps {
  ticket: TicketDetail
}

export function ConversationPanel({ ticket }: ConversationPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [ticket.messages.length])

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        {ticket.messages.length === 0 ? (
          <p className="text-sm text-gray-400 italic text-center py-8">Aucun message pour le moment.</p>
        ) : (
          ticket.messages.map((msg) => (
            <MessageBubble key={msg.id} msg={msg} />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Reply editor */}
      <ReplyEditor ticket={ticket} />
    </div>
  )
}
