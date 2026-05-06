import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  // Order statuses — full lifecycle
  pending:     { label: 'En attente',   className: 'bg-gray-100 text-gray-600' },
  searching:   { label: 'Recherche',    className: 'bg-blue-100 text-blue-700' },
  assigned:    { label: 'Assigné',      className: 'bg-indigo-100 text-indigo-800' },
  collecting:  { label: 'Collecte',     className: 'bg-yellow-100 text-yellow-800' },
  collected:   { label: 'Collecté',     className: 'bg-amber-100 text-amber-800' },
  delivering:  { label: 'Livraison',    className: 'bg-orange-100 text-orange-800' },
  delivered:   { label: 'Livré',        className: 'bg-green-100 text-green-800' },
  cancelled:   { label: 'Annulé',       className: 'bg-red-100 text-red-800' },
  failed:      { label: 'Échoué',       className: 'bg-gray-100 text-gray-600' },
  // Legacy aliases
  confirmed:   { label: 'Confirmé',     className: 'bg-blue-100 text-blue-800' },
  en_route:    { label: 'En route',     className: 'bg-orange-100 text-orange-800' },
  // Driver statuses
  active:      { label: 'Actif',      className: 'bg-green-100 text-green-800' },
  suspended:   { label: 'Suspendu',   className: 'bg-yellow-100 text-yellow-800' },
  banned:      { label: 'Banni',      className: 'bg-red-100 text-red-800' },
  // Client statuses
  // Ticket statuses
  open:        { label: 'Ouvert',     className: 'bg-red-100 text-red-800' },
  in_progress: { label: 'En cours',   className: 'bg-blue-100 text-blue-800' },
  waiting:     { label: 'En attente', className: 'bg-yellow-100 text-yellow-800' },
  resolved:    { label: 'Résolu',     className: 'bg-green-100 text-green-800' },
  closed:      { label: 'Fermé',      className: 'bg-gray-100 text-gray-600' },
  // Ticket priorities
  urgent:      { label: 'Urgent',     className: 'bg-red-600 text-white' },
  high:        { label: 'Haute',      className: 'bg-orange-500 text-white' },
  normal:      { label: 'Normale',    className: 'bg-yellow-400 text-white' },
  low:         { label: 'Basse',      className: 'bg-gray-300 text-gray-700' },
}

interface StatusBadgeProps {
  status: string
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, className: 'bg-gray-100 text-gray-600' }
  return (
    <Badge className={cn('font-medium text-xs', config.className, className)}>
      {config.label}
    </Badge>
  )
}
