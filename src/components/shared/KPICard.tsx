import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface KPICardProps {
  title: string
  value: string | number
  delta?: string
  deltaUp?: boolean
  icon: LucideIcon
  threshold?: 'ok' | 'warning' | 'error'
  className?: string
}

const THRESHOLD_COLORS = {
  ok:      'text-success',
  warning: 'text-warning',
  error:   'text-error',
}

export function KPICard({ title, value, delta, deltaUp, icon: Icon, threshold = 'ok', className }: KPICardProps) {
  return (
    <Card className={cn('hover:shadow-md transition-shadow', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm text-gray-500 font-medium">{title}</p>
            <p className={cn('text-2xl font-bold font-display', THRESHOLD_COLORS[threshold])}>
              {value}
            </p>
            {delta && (
              <p className={cn('text-xs font-medium', deltaUp ? 'text-success' : 'text-error')}>
                {deltaUp ? '▲' : '▼'} {delta}
              </p>
            )}
          </div>
          <div className={cn('p-2.5 rounded-lg', threshold === 'error' ? 'bg-red-50' : threshold === 'warning' ? 'bg-yellow-50' : 'bg-orange-50')}>
            <Icon className={cn('h-5 w-5', THRESHOLD_COLORS[threshold])} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
