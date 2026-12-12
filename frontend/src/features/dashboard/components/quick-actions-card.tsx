import {
  FilePlus2,
  CalendarDays,
  CheckCircle2,
  ArrowLeft
} from 'lucide-react'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { createRequestOptions } from '@/features/meeting-requests/lib/create-request-options'
import { cn } from '@/lib/utils'

type QuickActionsCardProps = {
  canCreateRequest: boolean
}

export function QuickActionsCard({ canCreateRequest }: QuickActionsCardProps) {
  if (!canCreateRequest) {
    return (
      <Card className="border border-border/70 shadow-sm">
        <CardHeader className="p-4 sm:p-5 border-b border-border/60">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">دسترسی‌های سریع</h3>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-muted/40 text-muted-foreground text-xs">
            <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
            <span>شما به عنوان کاربر مشاهده‌گر در سیستم فعال هستید.</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border border-border/70 shadow-sm">
      <CardHeader className="p-4 sm:p-5 border-b border-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FilePlus2 className="size-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">ثبت درخواست جدید</h3>
          </div>
          <span className="text-[11px] text-muted-foreground">انتخاب نوع جلسه</span>
        </div>
      </CardHeader>

      <CardContent className="p-3 sm:p-4 space-y-2">
        {createRequestOptions.map((act) => {
          const Icon = act.icon
          return (
            <a
              key={act.to}
              href={act.to}
              className="flex items-center justify-between p-3 rounded-xl border border-transparent hover:border-border/80 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-all duration-150 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    'size-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                    act.accentColor
                  )}
                >
                  <Icon className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                    {act.label}
                  </span>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {act.description}
                  </p>
                </div>
              </div>

              <div className="size-7 rounded-lg flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors shrink-0 ms-2">
                <ArrowLeft className="size-3.5" />
              </div>
            </a>
          )
        })}
      </CardContent>
    </Card>
  )
}
