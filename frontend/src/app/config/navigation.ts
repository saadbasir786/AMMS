import type { ApplicationShellNavItem } from '@/components/layout/application-shell'
import { authorityMeetingsVisible } from '@/features/meeting-requests/lib/create-request-options'
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardCheck,
  FilePlus2,
  Fingerprint,
  LayoutDashboard,
  MapPin,
  Monitor,
  Network,
  ShieldCheck,
  Users,
} from 'lucide-react'

export const navigationItems: ApplicationShellNavItem[] = [
  { to: '/dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { to: '/meeting-requests', label: 'درخواست‌های جلسه', icon: FilePlus2, roles: ['EMPLOYEE', 'DIRECTOR', 'EXECUTIVE_MANAGEMENT', 'AUTHORITY_OFFICE', 'EXECUTIVE_SECRETARY', 'HIGH_AUTHORITY'] },
  { to: '/incoming-meeting-requests', label: 'درخواست‌های وارده', icon: ClipboardCheck, roles: ['EXECUTIVE_MANAGEMENT', 'DIRECTOR'] },
  ...(authorityMeetingsVisible ? [
    { to: '/incoming-high-authority', label: 'درخواست‌های دفتر مقام', icon: ShieldCheck, roles: ['AUTHORITY_OFFICE', 'EXECUTIVE_SECRETARY', 'HIGH_AUTHORITY'] },
    { to: '/incoming-authority-initiated', label: 'دستورهای ابتکاری مقام', icon: ShieldCheck, roles: ['AUTHORITY_OFFICE', 'EXECUTIVE_SECRETARY', 'HIGH_AUTHORITY'] },
  ] : []),
  { to: '/approvals', label: 'تأیید درخواست‌ها', icon: ClipboardCheck, role: 'DIRECTOR' },
  { to: '/delegations', label: 'تفویض صلاحیت‌ها', icon: ShieldCheck, role: 'DIRECTOR' },
  { to: '/meetings', label: 'جلسات', icon: CalendarDays, roles: ['EMPLOYEE', 'DIRECTOR', 'DEPUTY_DIRECTOR', 'EXECUTIVE_MANAGEMENT', 'AUTHORITY_OFFICE', 'EXECUTIVE_SECRETARY', 'HIGH_AUTHORITY'] },
  { to: '/action-items', label: 'اقدامات من', icon: ClipboardCheck, roles: ['EMPLOYEE', 'DIRECTOR', 'EXECUTIVE_MANAGEMENT', 'AUTHORITY_OFFICE', 'EXECUTIVE_SECRETARY', 'HIGH_AUTHORITY'] },
  { to: '/notifications', label: 'اعلان‌ها', icon: Bell },
  { to: '/admin/organization', label: 'تشکیلات و پرسنل', icon: Network, role: 'SYSTEM_ADMIN' },
  { to: '/admin/meeting-venues', label: 'محل‌های جلسات', icon: MapPin, role: 'SYSTEM_ADMIN' },
  { to: '/admin/users', label: 'کاربران', icon: Users, role: 'SYSTEM_ADMIN' },
  { to: '/admin/roles', label: 'نقش‌ها و دسترسی‌ها', icon: ShieldCheck, role: 'SYSTEM_ADMIN' },
  { to: '/admin/terminals', label: 'ترمینال‌ها', icon: Monitor, role: 'SYSTEM_ADMIN' },
  { to: '/admin/biometrics', label: 'بایومتریک', icon: Fingerprint, role: 'SYSTEM_ADMIN' },
  { to: '/reports', label: 'گزارش‌ها و تحلیل', icon: BarChart3, roles: ['EXECUTIVE_MANAGEMENT', 'HIGH_AUTHORITY', 'AUTHORITY_OFFICE', 'EXECUTIVE_SECRETARY', 'DIRECTOR'] },
]
