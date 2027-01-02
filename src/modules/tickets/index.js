import { Ticket } from 'lucide-react'

export const TicketsModule = {
  id: 'tickets',
  nav: [
    { to: '/tickets', text: 'Tickets', icon: Ticket, section: 'operations', permission: 'tickets.read' },
  ],
  routes: [
    { path: '/tickets/:id?', load: () => import('../../pages/tickets/TicketsPage') },
  ],
}
