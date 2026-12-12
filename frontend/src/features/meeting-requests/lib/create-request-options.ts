import { Building, Layers, ShieldCheck, Sparkles, Users2, type LucideIcon } from 'lucide-react'
import type { CreateMeetingMode } from '../types'

// Authority meeting entry points are deferred for the first release.
export const authorityMeetingsVisible = false

type CreateRequestOption = {
  mode: CreateMeetingMode
  to: string
  label: string
  description: string
  icon: LucideIcon
  accentColor: string
}

const directorateOptions: CreateRequestOption[] = [
  {
    mode: 'internal',
    to: '/meeting-requests/create',
    label: 'جلسه داخلی ریاست',
    description: 'ثبت درخواست جلسه در داخل یک ریاست',
    icon: Building,
    accentColor: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-300',
  },
  {
    mode: 'inter-directorate',
    to: '/meeting-requests/create-inter-directorate',
    label: 'جلسه بین دو ریاست',
    description: 'هماهنگی جلسه مشترک میان دو ریاست',
    icon: Users2,
    accentColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
  {
    mode: 'multi-directorate',
    to: '/meeting-requests/create-multi-directorate',
    label: 'جلسه چندریاستی',
    description: 'تشکیل جلسه با اشتراک حداقل سه ریاست',
    icon: Layers,
    accentColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-300',
  },
]

const authorityOptions: CreateRequestOption[] = [
  {
    mode: 'high-authority',
    to: '/meeting-requests/create-high-authority',
    label: 'جلسه با مقام عالی',
    description: 'درخواست جلسه رسمی با حضور مقام عالی',
    icon: ShieldCheck,
    accentColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300',
  },
  {
    mode: 'multi-high-authority',
    to: '/meeting-requests/create-multi-high-authority',
    label: 'جلسه چندریاستی با مقام عالی',
    description: 'نشست چند ریاست با حضور مقام عالی',
    icon: ShieldCheck,
    accentColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-300',
  },
  {
    mode: 'authority-initiated',
    to: '/meeting-requests/create-authority-initiated',
    label: 'جلسه به ابتکار مقام عالی',
    description: 'جلسه صادره بر اساس هدایت مقام عالی',
    icon: Sparkles,
    accentColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
]

export const createRequestOptions = authorityMeetingsVisible
  ? [...directorateOptions, ...authorityOptions]
  : directorateOptions

export const deferredCreateRequestPaths = authorityMeetingsVisible
  ? []
  : authorityOptions.map(({ to }) => to)
