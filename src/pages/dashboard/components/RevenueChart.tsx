import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { format, subDays } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchRevenue } from '@/api/dashboard.api'

function formatFCFA(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000)     return `${(value / 1_000).toFixed(0)}K`
  return `${value}`
}

export function RevenueChart() {
  const [from, setFrom] = useState(format(subDays(new Date(), 29), 'yyyy-MM-dd'))
  const [to,   setTo]   = useState(format(new Date(), 'yyyy-MM-dd'))

  const { data = [], isLoading } = useQuery({
    queryKey: ['revenue', from, to],
    queryFn:  () => fetchRevenue(from, to),
    placeholderData: [],
  })

  // Format date labels to DD/MM
  const chartData = data.map((d) => ({
    ...d,
    label: d.date.slice(5).replace('-', '/'),
  }))

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
        <CardTitle className="text-base">Chiffre d'affaires 30 j</CardTitle>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary/40"
          />
          <span>—</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary/40"
          />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-56">
            <div className="w-full h-full bg-gray-100 rounded animate-pulse" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tickFormatter={formatFCFA} tick={{ fontSize: 11 }} width={42} />
              <Tooltip
                formatter={(value) => [`${(value as number).toLocaleString('fr-FR')} FCFA`, 'CA']}
                labelFormatter={(label) => `Jour: ${label}`}
              />
              <Bar dataKey="revenue" name="CA" fill="#FF6B2B" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
