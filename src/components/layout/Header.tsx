import { useLocation, Link } from 'react-router-dom'
import { Menu, ChevronRight, LogOut, User } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Avatar from '@radix-ui/react-avatar'
import { useUIStore } from '@/store/ui.store'
import { useAdminStore } from '@/store/auth.store'
import { Button } from '@/components/ui/button'

const ROUTE_LABELS: Record<string, string> = {
  '':              'Dashboard',
  orders:          'Commandes',
  drivers:         'Livreurs',
  clients:         'Clients',
  support:         'Support',
  finance:         'Finances',
  analytics:       'Analytics',
  notifications:   'Notifications',
  settings:        'Paramètres',
  auth:            'Authentification',
  kyc:             'Validation KYC',
}

function Breadcrumb() {
  const { pathname } = useLocation()
  const segments = pathname.split('/').filter(Boolean)

  if (segments.length === 0) {
    return (
      <span className="text-sm font-medium text-gray-700">Dashboard</span>
    )
  }

  return (
    <nav className="flex items-center gap-1.5 text-sm">
      <Link to="/" className="text-gray-400 hover:text-primary transition-colors">
        Dashboard
      </Link>
      {segments.map((seg, i) => {
        const to = '/' + segments.slice(0, i + 1).join('/')
        const label = ROUTE_LABELS[seg] ?? seg
        const isLast = i === segments.length - 1
        return (
          <span key={to} className="flex items-center gap-1.5">
            <ChevronRight size={14} className="text-gray-300" />
            {isLast ? (
              <span className="font-medium text-gray-700">{label}</span>
            ) : (
              <Link to={to} className="text-gray-400 hover:text-primary transition-colors">
                {label}
              </Link>
            )}
          </span>
        )
      })}
    </nav>
  )
}

export function Header() {
  const { toggleSidebar } = useUIStore()
  const { user, logout } = useAdminStore()

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'AD'

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6 gap-4">
      {/* Sidebar toggle (mobile) */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden p-2 rounded-md hover:bg-gray-100 text-gray-500"
      >
        <Menu size={20} />
      </button>

      {/* Breadcrumb */}
      <div className="flex-1">
        <Breadcrumb />
      </div>

      {/* Avatar + dropdown */}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button className="flex items-center gap-2.5 hover:opacity-80 transition-opacity outline-none">
            <Avatar.Root className="w-8 h-8 rounded-full overflow-hidden bg-primary flex items-center justify-center">
              {user?.avatar ? (
                <Avatar.Image src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : null}
              <Avatar.Fallback className="text-white text-xs font-bold">
                {initials}
              </Avatar.Fallback>
            </Avatar.Root>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium text-gray-700 leading-none">{user?.name ?? 'Admin'}</p>
              <p className="text-xs text-gray-400 mt-0.5">{user?.role ?? ''}</p>
            </div>
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            className="z-50 min-w-[180px] bg-white rounded-lg border shadow-md p-1 mt-2"
          >
            <DropdownMenu.Item className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 rounded-md hover:bg-gray-50 cursor-pointer outline-none">
              <User size={14} />
              Mon profil
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-gray-100" />
            <DropdownMenu.Item
              onClick={logout}
              className="flex items-center gap-2 px-3 py-2 text-sm text-error rounded-md hover:bg-red-50 cursor-pointer outline-none"
            >
              <LogOut size={14} />
              Déconnexion
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  )
}
