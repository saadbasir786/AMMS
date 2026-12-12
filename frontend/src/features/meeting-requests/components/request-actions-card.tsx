import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CalendarCheck, ClipboardCheck, Eye, Loader2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { RequestActionsPanel, RequestDraftActions } from './request-actions-panel'
import { RequestDecisionActions } from './request-decision-actions'
import { RequestReturnNotice } from './request-return-notice'
import { interDirectorateReturn } from '../lib/inter-directorate-return'
import type { MeetingRequestActionCapabilities } from '../lib/request-capabilities'

type RequestActionsCardProps = {
  request: {
    id: number
    status: string
    flow_type: string
    requesting_unit_id: number
    units?: { organizational_unit_id: number; unit?: { name?: string } }[]
    meeting?: { id: number } | null
    actions?: { id: number; action: string; comment?: string | null }[]
  }
  capabilities: MeetingRequestActionCapabilities
  onAction: (url: string, body?: { reason: string }) => Promise<void>
  onEdit: () => void
  onReload: () => void
  canRequesterExec?: boolean
  canTargetExec?: boolean
}

export function RequestActionsCard({
  request, capabilities, onAction, onEdit, onReload, canRequesterExec, canTargetExec,
}: RequestActionsCardProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [error, setError] = useState('')

  const run = async (url: string, body?: { reason: string }) => {
    setBusyAction(url)
    setError('')
    try {
      await onAction(url, body)
      return true
    } catch (err: any) {
      const data = err?.response?.data
      setError(data?.errors?.reason?.[0] || data?.message || data?.error?.message || 'انجام عملیات با خطا مواجه شد.')
      return false
    } finally {
      setBusyAction(null)
    }
  }

  const { status, meeting } = request
  const bilateral = request.flow_type === 'INTER_DIRECTORATE'
  const multi = request.flow_type === 'MULTI_DIRECTORATE'
  const returned = interDirectorateReturn(request)
  const multiReturned = multi && ['RETURNED_TO_REQUESTER', 'TARGET_ACTION_REQUIRED'].includes(status)
  const submit = returned ? returned.endpoint : bilateral ? 'submit-inter-directorate' : multi ? 'submit-multi' : 'submit'
  const canSubmit = returned ? capabilities.resubmit : capabilities.submit
  const internalReview = capabilities.approve || capabilities.return_for_revision || capabilities.reject
  const reviews = (capabilities.directorate_reviews ?? []).filter(review =>
    review.start_review || review.approve || review.return_for_revision || review.reject)

  const scheduling = capabilities.bilateral_scheduling
  const start = capabilities.start_scheduling ? 'start-scheduling'
    : bilateral && scheduling?.start ? 'start-inter-directorate-scheduling'
    : multi && status === 'MULTILATERAL_APPROVED' && canRequesterExec ? 'start-multi-scheduling'
    : null
  const participants = bilateral && status === 'BILATERAL_APPROVED'
    && Object.values(scheduling?.sides ?? {}).some(side => side.nominate || side.confirm)
  const scheduleLink = `/meeting-requests/${request.id}/${multi ? 'multi-scheduling' : 'scheduling'}`
  const openSchedule = capabilities.open_scheduling || (
    ['SCHEDULING', 'SCHEDULE_CONFIRMED'].includes(status)
    && (multi || (bilateral && (canRequesterExec || canTargetExec || scheduling?.finalize)))
  )
  const hasAction = canSubmit || capabilities.edit || internalReview || reviews.length
    || start || participants || openSchedule || meeting

  return (
    <RequestActionsPanel>
      {error && (
        <Alert variant="destructive" className="text-xs p-3 rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription>
            {error}
            <Button variant="outline" size="sm" onClick={onReload}>تلاش مجدد</Button>
          </AlertDescription>
        </Alert>
      )}
      {returned && <RequestReturnNotice {...returned} />}
      {multiReturned && (
        <Alert className="rounded-xl border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/20">
          <AlertCircle className="size-4" />
          <AlertDescription>درخواست برای اصلاح یا ارائهٔ وضاحت برگشت داده شده است.</AlertDescription>
        </Alert>
      )}
      <RequestDraftActions
        onEdit={capabilities.edit ? onEdit : undefined}
        onSubmit={canSubmit ? () => run(submit) : undefined}
        submitLabel={returned ? `ارسال مجدد به ${returned.destination}` : undefined}
        submitting={busyAction === submit}
        busy={!!busyAction}
      />
      {internalReview && (
        <RequestDecisionActions
          capabilities={capabilities}
          scope={{ side: 'internal' }}
          delegated={capabilities.approve_with_delegation}
          busyAction={busyAction}
          run={run}
        />
      )}
      {reviews.map(review => {
        const id = review.unit_id
        const unit = request.units?.find(row => Number(row.organizational_unit_id) === id)
        const requester = id === Number(request.requesting_unit_id)
        const name = unit?.unit?.name || (requester ? 'ریاست درخواست‌کننده' : 'ریاست مقصد')
        const reviewUrl = multi ? `multi/target-units/${id}/review` : 'target-review'
        return review.start_review ? (
          <div key={id} className="space-y-2.5">
            <h4 className="text-xs font-semibold">{name}</h4>
            <Button
              className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2"
              disabled={!!busyAction}
              onClick={() => run(reviewUrl)}
            >
              {busyAction === reviewUrl ? <Loader2 className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
              آغاز بررسی درخواست
            </Button>
          </div>
        ) : (
          <RequestDecisionActions
            key={id}
            capabilities={review}
            scope={requester ? { side: 'requester', multi } : { side: 'target', multi, unitId: id }}
            unitName={name}
            busyAction={busyAction}
            run={run}
          />
        )
      })}
      {start && (
        <Button
          className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2"
          disabled={!!busyAction}
          onClick={() => run(start)}
        >
          {busyAction === start ? <Loader2 className="size-4 animate-spin" /> : <CalendarCheck className="size-4" />}
          {bilateral ? 'آغاز مذاکرهٔ زمان‌بندی' : 'آغاز زمان‌بندی جلسه'}
        </Button>
      )}
      {participants && (
        <Button asChild variant="outline" className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2 border-primary text-primary hover:bg-primary/5">
          <Link to={scheduleLink}><Users className="size-4" />معرفی و تأیید اشتراک‌کنندگان</Link>
        </Button>
      )}
      {openSchedule && (
        <Button asChild variant="outline" className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2 border-primary text-primary hover:bg-primary/5">
          <Link to={scheduleLink}>
            <CalendarCheck className="size-4" />
            {scheduling?.finalize ? 'بازبینی و صدور جلسهٔ رسمی'
              : bilateral && status === 'SCHEDULE_CONFIRMED' ? 'مشاهدهٔ زمان‌بندی تأییدشده'
              : 'ادامه تنظیم زمان‌بندی جلسه'}
          </Link>
        </Button>
      )}
      {meeting && (
        <Button asChild variant="outline" className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2">
          <Link to={`/meetings/${meeting.id}`}><Eye className="size-4" />مشاهدهٔ جلسهٔ ایجادشده</Link>
        </Button>
      )}
      {!hasAction && !returned && !multiReturned && (
        <p className="rounded-xl border border-border/70 bg-muted/40 px-3 py-3 text-center text-[11px] leading-5 text-muted-foreground">
          در وضعیت فعلی، اقدامی برای شما وجود ندارد.
        </p>
      )}
    </RequestActionsPanel>
  )
}
