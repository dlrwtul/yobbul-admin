import { create } from 'zustand'

interface UIState {
  sidebarOpen:         boolean
  openTickets:         number
  urgentUnassigned:    number
  setSidebarOpen:      (open: boolean) => void
  toggleSidebar:       () => void
  setOpenTickets:      (count: number) => void
  setUrgentUnassigned: (count: number) => void
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen:         true,
  openTickets:         0,
  urgentUnassigned:    0,
  setSidebarOpen:      (open) => set({ sidebarOpen: open }),
  toggleSidebar:       () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setOpenTickets:      (count) => set({ openTickets: count }),
  setUrgentUnassigned: (count) => set({ urgentUnassigned: count }),
}))
