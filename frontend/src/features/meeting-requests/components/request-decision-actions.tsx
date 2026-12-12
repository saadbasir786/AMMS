import { useId, useState } from 'react'
import { CheckCircle2, Loader2, RotateCcw, XCircle } from 'lucide-react'
import { ConfirmDialog } from '@/components/amms/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { ReviewCapabilities } from '../lib/request-capabilities'

export type DecisionScope =
  | { side: 'internal' }
  | { side: 'requester'; multi: boolean }
  | { side: 'target'; multi: boolean; unitId: number }

function decisionPrefix(scope: DecisionScope) {
  switch (scope.side) {
    case 'internal': return ''
    case 'requester': return scope.multi ? 'multi/requester-' : 'requester-'
    case 'target': return scope.multi ? `multi/target-units/${scope.unitId}/` : 'target-'
  }
}

type DecisionProps = {
  capabilities: ReviewCapabilities
  scope: DecisionScope
  unitName?: string
  delegated?: boolean
  busyAction: string | null
  run: (url: string, body?: { reason: string }) => Promise<boolean>
}

export function RequestDecisionActions({
  capabilities, scope, unitName, delegated, busyAction, run,
}: DecisionProps) {
  const reasonId = useId()
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState<'return' | 'reject' | null>(null)
  const { approve, return_for_revision: canReturn, reject } = capabilities
  const prefix = decisionPrefix(scope)
  const returnLabel = scope.side === 'target' ? 'برگشت جهت وضاحت' : 'برگشت جهت اصلاح'
  const label = pending === 'reject' ? 'رد درخواست' : returnLabel
  const minimum = scope.side === 'internal' ? 1 : 3
  const length = Array.from(reason.trim()).length
  const invalid = length < minimum || length > 2000

  return (
    <div className="space-y-2.5">
      {unitName && <h4 className="text-xs font-semibold">{unitName}</h4>}
      {approve && (
        <Button
          type="button"
          className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
          disabled={!!busyAction}
          onClick={() => run(prefix + 'approve')}
          title={delegated ? 'تأیید با صلاحیت تفویض‌شده' : undefined}
        >
          {busyAction === prefix + 'approve'
            ? <Loader2 className="size-4 animate-spin" />
            : <CheckCircle2 className="size-4" />}
          <span>تأیید درخواست جلسه</span>
        </Button>
      )}
      {approve && delegated && (
        <p className="text-center text-[11px] text-muted-foreground">
          تأیید با صلاحیت تفویض‌شده ثبت می‌شود.
        </p>
      )}
      {(canReturn || reject) && (
        <>
          <div className="space-y-1.5 pt-1">
            <label htmlFor={reasonId} className="text-[11px] font-semibold text-muted-foreground block">
              دلیل {canReturn && reject ? 'برگشت یا رد' : canReturn ? 'برگشت' : 'رد'} درخواست
            </label>
            <Textarea
              id={reasonId}
              rows={2}
              placeholder="دلیل تصمیم خود را بنویسید…"
              value={reason}
              disabled={!!busyAction}
              onChange={event => setReason(event.target.value)}
              aria-describedby={reasonId + '-hint'}
              className="text-xs rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 resize-y"
            />
            <p id={reasonId + '-hint'} className="text-[11px] text-muted-foreground">
              {length > 2000 ? 'دلیل نباید بیشتر از ۲۰۰۰ نویسه باشد.'
                : minimum === 3 ? 'حداقل ۳ نویسه برای ثبت دلیل لازم است.' : 'نوشتن دلیل الزامی است.'}
            </p>
          </div>
          <div className={canReturn && reject ? 'grid grid-cols-2 gap-2' : 'grid'}>
            {canReturn && (
              <Button
                type="button"
                variant="outline"
                className="min-h-9 h-auto whitespace-normal text-xs font-semibold rounded-xl gap-1.5 px-1.5 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                disabled={!!busyAction || invalid}
                onClick={() => setPending('return')}
              >
                <RotateCcw className="size-3.5" />
                <span>{returnLabel}</span>
              </Button>
            )}
            {reject && (
              <Button
                type="button"
                variant="destructive"
                className="min-h-9 h-auto whitespace-normal text-xs font-semibold rounded-xl gap-1.5 px-1.5"
                disabled={!!busyAction || invalid}
                onClick={() => setPending('reject')}
              >
                <XCircle className="size-3.5" />
                <span>رد درخواست</span>
              </Button>
            )}
          </div>
          <ConfirmDialog
            open={!!pending}
            onOpenChange={open => { if (!open) setPending(null) }}
            title={`${label} انجام شود؟`}
            description="این اقدام در تاریخچهٔ درخواست ثبت می‌شود."
            confirmLabel={label}
            variant={pending === 'reject' ? 'destructive' : 'default'}
            onConfirm={async () => {
              if (!pending || busyAction || invalid) return false
              if (await run(prefix + pending, { reason: reason.trim() })) setReason('')
            }}
          >
            {unitName && <strong className="text-xs">{unitName}</strong>}
            <p className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm">{reason.trim()}</p>
          </ConfirmDialog>
        </>
      )}
    </div>
  )
}
