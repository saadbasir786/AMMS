import type { ReactNode } from 'react'
import { Edit3, Loader2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

export function RequestActionsPanel({ children }: { children: ReactNode }) {
  return (
    <Card className="rounded-2xl border border-border/70 shadow-xs" dir="rtl">
      <CardHeader className="p-4 sm:p-5 border-b border-border/60">
        <h3 className="text-xs sm:text-sm font-bold text-foreground">اقدامات قابل انجام</h3>
        <p className="text-[11px] text-muted-foreground">عملیات مجاز متناسب با وضعیت فعلی درخواست</p>
      </CardHeader>
      <CardContent className="p-4 sm:p-5 space-y-3.5">{children}</CardContent>
    </Card>
  )
}

type RequestDraftActionsProps = {
  onSubmit?: () => void
  onEdit?: () => void
  submitLabel?: string
  submitting: boolean
  busy: boolean
}

export function RequestDraftActions({
  onSubmit,
  onEdit,
  submitLabel = 'ارسال برای تأیید',
  submitting,
  busy,
}: RequestDraftActionsProps) {
  return (
    <>
      {onSubmit && (
        <Button
          className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2"
          disabled={busy}
          onClick={onSubmit}
        >
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          <span>{submitLabel}</span>
        </Button>
      )}
      {onEdit && (
        <Button
          variant="outline"
          className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2 border-primary text-primary hover:bg-primary/5"
          disabled={busy}
          onClick={onEdit}
        >
          <Edit3 className="size-4" />
          <span>اصلاح و بازبینی درخواست</span>
        </Button>
      )}
    </>
  )
}
