import { useQuery } from '@tanstack/react-query'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchPaymentBreakdown } from '@/api/dashboard.api'

const METHOD_COLORS: Record<string, string> = {
  wave:     '#0F3460',
  cinetpay: '#FF6B2B',
  cash:     '#10B981',
  other:    '#94A3B8',
}

function labelColor(method: string) {
  return METHOD_COLORS[method.toLowerCase()] ?? METHOD_COLORS.other
}

export function PaymentsChart() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['payments-breakdown'],
    queryFn:  fetchPaymentBreakdown,
    placeholderData: [],
  })

  const chartData = data.map((d) => ({
    name:   d.method,
    value:  d.count,
    amount: d.amount,
    color:  labelColor(d.method),
  }))

  const total = chartData.reduce((s, d) => s + d.value, 0)

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Modes de paiement</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-56 flex items-center justify-center">
            <div className="w-40 h-40 rounded-full bg-gray-100 animate-pulse" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={88}
                paddingAngle={3}
                dataKey="value"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value, _name, props) => [
                  `${value as number} commandes (${total ? Math.round((value as number) / total * 100) : 0}%)`,
                  (props.payload as { name?: string })?.name,
                ]}
              />
              <Legend
                formatter={(value) => (
                  <span className="text-xs capitalize">{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
