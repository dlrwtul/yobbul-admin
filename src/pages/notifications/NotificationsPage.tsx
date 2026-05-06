import { Card, CardContent } from '@/components/ui/card'
export function NotificationsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold font-display text-dark">Notifications & Communications</h1>
      <Card><CardContent className="p-8 text-center text-gray-400">Push + SMS — <code>PushNotifForm.tsx</code></CardContent></Card>
    </div>
  )
}
