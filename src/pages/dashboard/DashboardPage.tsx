import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Package, Truck, TrendingUp, Clock, DollarSign, AlertCircle } from 'lucide-react'
import { KPICard } from '@/components/shared/KPICard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchKpis, type KpiData } from '@/api/dashboard.api'
import { OrdersChart } from './components/OrdersChart'
import { RevenueChart } from './components/RevenueChart'
import { PaymentsChart } from './components/PaymentsChart'
import { OpsMap } from './components/OpsMap'

// ── KPI skeleton ──────────────────────────────────────────────────────────────

function KpiSkeleton() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="h-3 w-32 bg-gray-200 rounded animate-pulse" />
            <div className="h-7 w-20 bg-gray-200 rounded animate-pulse" />
            <div className="h-2.5 w-24 bg-gray-100 rounded animate-pulse" />
          </div>
          <div className="w-10 h-10 bg-gray-100 rounded-lg animate-pulse" />
        </div>
      </CardContent>
    </Card>
  )
}

// ── KPI data → card props ─────────────────────────────────────────────────────

function buildKpiCards(d: KpiData) {
  return [
    {
      title:     'Commandes en cours',
      value:     d.activeOrders.value,
      delta:     `${d.activeOrders.delta > 0 ? '+' : ''}${d.activeOrders.delta}% vs hier`,
      deltaUp:   d.activeOrders.delta >= 0,
      icon:      Package,
      threshold: 'ok' as const,
    },
    {
      title:     'Livreurs actifs',
      value:     `${d.activeDrivers.value}/${d.activeDrivers.total}`,
      delta:     `${Math.round(d.activeDrivers.value / d.activeDrivers.total * 100)}% online`,
      deltaUp:   true,
      icon:      Truck,
      threshold: 'ok' as const,
    },
    {
      title:     'Taux de complétion',
      value:     `${d.completionRate.value}%`,
      delta:     `${d.completionRate.delta > 0 ? '+' : ''}${d.completionRate.delta}% vs hier`,
      deltaUp:   d.completionRate.delta >= 0,
      icon:      TrendingUp,
      threshold: d.completionRate.value < 80 ? ('warning' as const) : ('ok' as const),
    },
    {
      title:     'Temps moyen livraison',
      value:     `${d.avgDeliveryTime.value} min`,
      delta:     `${d.avgDeliveryTime.delta > 0 ? '+' : ''}${d.avgDeliveryTime.delta} min`,
      deltaUp:   d.avgDeliveryTime.delta <= 0,
      icon:      Clock,
      threshold: d.avgDeliveryTime.value > 45 ? ('warning' as const) : ('ok' as const),
    },
    {
      title:     'CA du jour',
      value:     `${(d.dailyRevenue.value / 1000).toFixed(0)}K FCFA`,
      delta:     `${d.dailyRevenue.delta > 0 ? '+' : ''}${d.dailyRevenue.delta}%`,
      deltaUp:   d.dailyRevenue.delta >= 0,
      icon:      DollarSign,
      threshold: 'ok' as const,
    },
    {
      title:     'Incidents ouverts',
      value:     d.openIncidents.value,
      delta:     `${d.openIncidents.delta > 0 ? '+' : ''}${d.openIncidents.delta} vs hier`,
      deltaUp:   d.openIncidents.delta <= 0,
      icon:      AlertCircle,
      threshold: d.openIncidents.value > 10 ? ('error' as const)
                : d.openIncidents.value > 5  ? ('warning' as const)
                : ('ok' as const),
    },
  ]
}

// ── Page tabs ─────────────────────────────────────────────────────────────────

type Tab = 'charts' | 'map'

// ── Page ──────────────────────────────────────────────────────────────────────

export function DashboardPage() {
  const [tab, setTab] = useState<Tab>('charts')

  const { data: kpis, isLoading: kpisLoading } = useQuery({
    queryKey: ['kpis'],
    queryFn:  fetchKpis,
    refetchInterval: 15_000,
  })

  const kpiCards = kpis ? buildKpiCards(kpis) : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-dark">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">Vue en temps réel — Dakar</p>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpisLoading
          ? Array.from({ length: 6 }).map((_, i) => <KpiSkeleton key={i} />)
          : kpiCards.map((kpi) => <KPICard key={kpi.title} {...kpi} />)
        }
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 border-b border-gray-200">
        {(['charts', 'map'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-dark'
            }`}
          >
            {t === 'charts' ? 'Analytiques' : 'Carte opérationnelle'}
          </button>
        ))}
      </div>

      {/* Charts tab */}
      {tab === 'charts' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <OrdersChart />
            <RevenueChart />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <PaymentsChart />
            {/* Placeholder for future 4th chart */}
            <Card>
              <CardHeader><CardTitle className="text-base">Zones chaudes</CardTitle></CardHeader>
              <CardContent>
                <div className="h-[220px] flex items-center justify-center text-sm text-gray-400 bg-gray-50 rounded">
                  Heatmap — disponible prochainement
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* OpsMap tab */}
      {tab === 'map' && <OpsMap />}
    </div>
  )
}
