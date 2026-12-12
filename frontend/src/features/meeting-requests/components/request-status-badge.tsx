import { cn } from '@/lib/utils'
import { statusLabels } from '@/app/config/labels'

function statusColor(status: string) {
  if (status === 'DRAFT') return 'bg-muted text-muted-foreground border-border'
  if (/REJECTED|CANCELLED/.test(status)) return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
  if (/RETURNED|ACTION_REQUIRED|CLARIFICATION_REQUIRED/.test(status)) return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
  if (/APPROVED|ACKNOWLEDGED|ISSUED|CONFIRMED|COMPLETED|HELD|CONVERTED_TO_MEETING/.test(status)) return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
  return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900'
}

export function RequestStatusBadge({ status, label }: { status?: string | null; label?: string }) {
  const code = status?.toUpperCase() || ''
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-medium', statusColor(code))}>
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {label || statusLabels[code] || 'نامشخص'}
    </span>
  )
}
