import { Card, CardContent } from '@/components/ui/card'
export function ClientsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold font-display text-dark">Clients</h1>
      <Card><CardContent className="p-8 text-center text-gray-400">Table clients + profil — <code>ClientsTable.tsx</code></CardContent></Card>
    </div>
  )
}
