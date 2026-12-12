import { Building, Layers, ShieldCheck, Sparkles, Users2, type LucideIcon } from 'lucide-react'
import type { CreateMeetingMode } from '../types'

// Authority meeting entry points are deferred for the first release.
export const authorityMeetingsVisible = false

type CreateRequestOption = {
  mode: CreateMeetingMode
  flowType: string
  to: string
  label: string
  description: string
  icon: LucideIcon
  accentColor: string
}

const directorateOptions: CreateRequestOption[] = [
  {
    mode: 'internal',
    flowType: 'INTERNAL_DIRECTORATE',
    to: '/meeting-requests/create',
    label: 'جلسه داخلی ریاست',
    description: 'ثبت درخواست جلسه در داخل یک ریاست',
    icon: Building,
    accentColor: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-300',
  },
  {
    mode: 'inter-directorate',
    flowType: 'INTER_DIRECTORATE',
    to: '/meeting-requests/create-inter-directorate',
    label: 'جلسه بین دو ریاست',
    description: 'هماهنگی جلسه مشترک میان دو ریاست',
    icon: Users2,
    accentColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
  {
    mode: 'multi-directorate',
    flowType: 'MULTI_DIRECTORATE',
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
    flowType: 'DIRECTORATE_WITH_HIGH_AUTHORITY',
    to: '/meeting-requests/create-high-authority',
    label: 'جلسه با مقام عالی',
    description: 'درخواست جلسه رسمی با حضور مقام عالی',
    icon: ShieldCheck,
    accentColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300',
  },
  {
    mode: 'multi-high-authority',
    flowType: 'MULTI_DIRECTORATE_WITH_HIGH_AUTHORITY',
    to: '/meeting-requests/create-multi-high-authority',
    label: 'جلسه چندریاستی با مقام عالی',
    description: 'نشست چند ریاست با حضور مقام عالی',
    icon: ShieldCheck,
    accentColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-300',
  },
  {
    mode: 'authority-initiated',
    flowType: 'HIGH_AUTHORITY_INITIATED',
    to: '/meeting-requests/create-authority-initiated',
    label: 'جلسه به ابتکار مقام عالی',
    description: 'جلسه صادره بر اساس هدایت مقام عالی',
    icon: Sparkles,
    accentColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
]

const allOptions = [...directorateOptions, ...authorityOptions]

export function meetingTypeLabel(flowType?: string | null) {
  return allOptions.find((option) => option.flowType === flowType)?.label
}

export function requestReference(request: { request_number?: string | null; flow_type?: string | null }) {
  return [request.request_number, meetingTypeLabel(request.flow_type)].filter(Boolean).join(' · ')
}

export const createRequestOptions = authorityMeetingsVisible
  ? allOptions
  : directorateOptions

export const deferredCreateRequestPaths = authorityMeetingsVisible
  ? []
  : authorityOptions.map(({ to }) => to)
