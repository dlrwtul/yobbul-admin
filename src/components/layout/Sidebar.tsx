import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Package, Truck, Users, Headphones,
  CreditCard, BarChart3, Bell, Settings, X, ClipboardList,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/store/ui.store'
import { usePermissions } from '@/hooks/usePermissions'

interface NavItem {
  to: string
  icon: React.ElementType
  label: string
  permission?: string
  badge?: number
}

const NAV_ITEMS: NavItem[] = [
  { to: '/',               icon: LayoutDashboard, label: 'Dashboard',      permission: 'dashboard.*' },
  { to: '/orders',         icon: Package,         label: 'Commandes',      permission: 'orders.read' },
  { to: '/drivers',        icon: Truck,           label: 'Livreurs',       permission: 'drivers.read' },
  { to: '/drivers/kyc',   icon: ClipboardList,   label: 'File KYC',       permission: 'kyc.*' },
  { to: '/clients',        icon: Users,           label: 'Clients',        permission: 'clients.*' },
  { to: '/support',        icon: Headphones,      label: 'Support' },
  { to: '/finance',        icon: CreditCard,      label: 'Finances',       permission: 'finance.*' },
  { to: '/analytics',      icon: BarChart3,       label: 'Analytics',      permission: 'analytics.read' },
  { to: '/notifications',  icon: Bell,            label: 'Notifications',  permission: 'notifications.*' },
  { to: '/settings',       icon: Settings,        label: 'Paramètres',     permission: 'settings.*' },
]

export function Sidebar() {
  const { sidebarOpen, setSidebarOpen, urgentUnassigned } = useUIStore()
  const { can } = usePermissions()

  const visibleItems = NAV_ITEMS.filter((item) =>
    !item.permission || can(item.permission)
  )

  return (
    <>
      {/* Backdrop (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 left-0 h-full w-60 bg-dark z-40 flex flex-col transition-transform duration-200',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-white font-bold font-display text-lg">Y</span>
            </div>
            <span className="text-white font-bold font-display text-lg tracking-wide">YOBBUL</span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-white/60 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <p className="px-5 pt-4 pb-2 text-[11px] font-medium text-white/30 uppercase tracking-widest">
          Navigation
        </p>

        {/* Nav links */}
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors group',
                  isActive
                    ? 'bg-primary text-white'
                    : 'text-white/60 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <item.icon size={18} className="shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.label === 'Support' && urgentUnassigned > 0 && (
                <span className="ml-auto bg-error text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 animate-pulse">
                  {urgentUnassigned > 99 ? '99+' : urgentUnassigned}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Version footer */}
        <div className="px-5 py-4 border-t border-white/10">
          <p className="text-[11px] text-white/25">Yobbul Admin v1.0</p>
        </div>
      </aside>
    </>
  )
}
