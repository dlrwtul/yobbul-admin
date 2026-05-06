import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'

export function Layout() {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      {/* Main area — offset by sidebar width on large screens */}
      <div className="flex flex-col flex-1 min-w-0 lg:pl-60">
        <Header />

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[1400px] mx-auto px-6 py-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
