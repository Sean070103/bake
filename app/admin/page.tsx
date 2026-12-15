import type { Metadata } from 'next'
import { AdminDashboard } from '@/components/admin-dashboard'

export const metadata: Metadata = {
  title: 'Admin Dashboard | Soft Bakes by Siestine',
  description: 'Track customer orders, cookie box bundles, kitchen prep, and payments.',
  robots: {
    index: false,
    follow: false,
  },
}

export default function AdminPage() {
  return <AdminDashboard />
}
