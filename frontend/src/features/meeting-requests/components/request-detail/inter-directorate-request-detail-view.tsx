import { useState } from 'react'
import { CalendarDays, Users } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { RequestDetailLayout } from '../request-detail-layout'
import { RequestParticipantsCard } from '../request-participants-card'
import { ConfirmDialog } from '@/components/amms/confirm-dialog'
import { RequestActionsPanel, RequestDraftActions } from '../request-actions-panel'
import { formatSolarDate } from '@/lib/calendar-utils'
import { RequestReturnNotice } from '../request-return-notice'
import { interDirectorateReturn } from '../../lib/inter-directorate-return'

export function InterDirectorateRequestDetailView({
  request,
  requester,
  target,
  canRequesterExec,
  canRequesterDirector,
  canTargetExec,
  canTargetDirector,
  purposeLabels,
  priorityLabels,
  onAction,
  canSubmitDraft,
  canResubmit,
  canManageParticipants,
  canIssueMeeting,
  onEdit,
}: {
  request: any
  requester: any
  target: any
  canRequesterExec: boolean
  canRequesterDirector: boolean
  canTargetExec: boolean
  canTargetDirector: boolean
  purposeLabels: Record<string, string>
  priorityLabels: Record<string, string>
  onAction: (url: string, body?: any) => Promise<void>
  canSubmitDraft: boolean
  canResubmit: boolean
  canManageParticipants: boolean
  canIssueMeeting: boolean
  onEdit?: () => void
}) {
  const [reason, setReason] = useState('')
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [confirmAction, setConfirmAction] = useState<null | {url: string; label: string; destructive?: boolean; body?: any}>(null)
  const nominations = (request.nominations || []).filter((n: any) => n.participant_stage === 'FINAL')
  const returned = interDirectorateReturn(request)

  const run = async (url: string, body?: any) => {
    setBusyAction(url)
    setError('')
    try {
      await onAction(url, body)
      setReason('')
      return true
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.response?.data?.error?.message || 'عملیات انجام نشد.')
      return false
    } finally {
      setBusyAction(null)
    }
  }

  const renderActionButtons = () => {
    if (request.status === 'DRAFT') {
      return (
        <RequestDraftActions
          onSubmit={canSubmitDraft ? () => run('submit-inter-directorate') : undefined}
          onEdit={onEdit}
          submitLabel="ارسال برای تأیید داخلی"
          submitting={busyAction === 'submit-inter-directorate'}
          busy={!!busyAction}
        />
      )
    }
    if (returned) {
      return <>
        <RequestReturnNotice {...returned} />
        <RequestDraftActions
          onEdit={onEdit}
          onSubmit={canResubmit ? () => run(returned.endpoint) : undefined}
          submitLabel={`ارسال مجدد به ${returned.destination}`}
          submitting={busyAction === returned.endpoint}
          busy={!!busyAction}
        />
      </>
    }
    if (request.status === 'PENDING_REQUESTER_APPROVAL' && canRequesterDirector) {
      return <>
        <Button className="w-full" disabled={!!busyAction} onClick={() => run('requester-approve')}>تأیید ریاست درخواست‌کننده</Button>
        <Textarea placeholder="دلیل برگشت یا رد" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button variant="outline" className="w-full" disabled={!!busyAction} onClick={() => setConfirmAction({url:'requester-return',label:'برگشت جهت اصلاح',body:{reason}})}>برگشت جهت اصلاح</Button>
        <Button variant="destructive" className="w-full" disabled={!!busyAction} onClick={() => setConfirmAction({url:'requester-reject',label:'رد داخلی',destructive:true,body:{reason}})}>رد داخلی</Button>
      </>
    }
    if (request.status === 'SUBMITTED_TO_TARGET' && canTargetExec) {
      return <Button className="w-full" disabled={!!busyAction} onClick={() => run('target-review')}>آغاز بررسی ریاست مقصد</Button>
    }
    if (request.status === 'UNDER_TARGET_REVIEW' && canTargetDirector) {
      return <>
        <Button className="w-full" disabled={!!busyAction} onClick={() => run('target-approve')}>تأیید ریاست مقصد</Button>
        <Textarea placeholder="دلیل برگشت یا رد" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button variant="outline" className="w-full" disabled={!!busyAction} onClick={() => setConfirmAction({url:'target-return',label:'برگشت جهت وضاحت',body:{reason}})}>برگشت جهت وضاحت</Button>
        <Button variant="destructive" className="w-full" disabled={!!busyAction} onClick={() => setConfirmAction({url:'target-reject',label:'رد توسط مقصد',destructive:true,body:{reason}})}>رد توسط مقصد</Button>
      </>
    }
    if (request.status === 'BILATERAL_APPROVED') {
      return <>
        {canRequesterExec && <Button className="w-full" disabled={!!busyAction} onClick={() => run('start-inter-directorate-scheduling')}>آغاز مذاکرهٔ زمان‌بندی</Button>}
        {canManageParticipants && <Button asChild variant="outline" className="w-full"><a href={`/meeting-requests/${request.id}/scheduling`}>معرفی و تأیید اشتراک‌کنندگان</a></Button>}
      </>
    }
    if (request.status === 'SCHEDULE_CONFIRMED' && (canIssueMeeting || canRequesterExec || canTargetExec)) {
      return <Button asChild className="w-full"><a href={`/meeting-requests/${request.id}/scheduling`}>
        {canIssueMeeting ? 'بازبینی و صدور جلسهٔ رسمی' : 'مشاهدهٔ زمان‌بندی تأییدشده'}
      </a></Button>
    }
    if (request.status === 'SCHEDULING' && (canRequesterExec || canTargetExec)) {
      return <Button asChild className="w-full"><a href={`/meeting-requests/${request.id}/scheduling`}>ورود به فضای زمان‌بندی</a></Button>
    }
    return null
  }

  return (
    <>
      <RequestDetailLayout
        request={request}
        purposeLabels={purposeLabels}
        priorityLabels={priorityLabels}
        actions={
          <RequestActionsPanel>
            {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
            {renderActionButtons()}
            {request.meeting ? <Button asChild variant="outline" className="w-full"><a href={`/meetings/${request.meeting.id}`}>مشاهدهٔ جلسهٔ رسمی</a></Button> : null}
          </RequestActionsPanel>
        }
      >
        <RequestParticipantsCard participants={request.participants?.filter((p: any) => p.participant_type === 'PROPOSED')} />
        <Card className="rounded-2xl border border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 p-4 sm:p-5">
            <CardTitle className="text-sm">اشتراک‌کنندگان نهایی به تفکیک ریاست</CardTitle>
            <Users className="size-5 text-muted-foreground" />
          </CardHeader>
          <CardContent className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
            {[requester, target].map((unit: any, index: number) => {
              const title = unit?.unit?.name || (index === 0 ? 'ریاست درخواست‌کننده' : 'ریاست مقصد')
              const people = nominations.filter((n: any) => Number(n.nominated_by_unit_id) === Number(unit?.organizational_unit_id))
              return <div key={`${unit?.organizational_unit_id || index}`} className="rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{title}</strong>
                  <Badge variant="outline">{(index === 0 ? request.requester_approved_at : request.target_approved_at) ? 'درخواست تأیید شده' : 'تأیید درخواست ثبت نشده'}</Badge>
                </div>
                <div className="mt-3 space-y-2">
                  {people.length ? people.map((n: any) => <div key={n.id} className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 p-2.5">
                    <div><strong className="block text-sm">{n.employee?.full_name || '—'}</strong><span className="text-xs text-muted-foreground">{n.nomination_status === 'CONFIRMED' ? 'تأیید و قفل شده' : 'نامزدشده'}</span></div>
                    <Badge variant="outline">{n.nomination_status === 'CONFIRMED' ? 'تأیید' : 'نامزد'}</Badge>
                  </div>) : <p className="text-sm text-muted-foreground">اشتراک‌کنندهٔ نهایی ثبت نشده است.</p>}
                </div>
              </div>
            })}
          </CardContent>
        </Card>

        {(request.schedule_proposals || []).length > 0 ? <Card className="rounded-2xl border border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 p-4 sm:p-5">
            <div className="space-y-1"><p className="text-xs text-muted-foreground">مذاکرهٔ زمان‌بندی</p><CardTitle className="text-base">تاریخچهٔ پیشنهادها</CardTitle></div>
            <CalendarDays className="size-5 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3 p-4 sm:p-5">
            {request.schedule_proposals.map((proposal: any) => <div key={proposal.id} className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div><strong className="block text-sm">{proposal.proposed_by_unit?.name || 'ریاست'}</strong><span className="text-xs text-muted-foreground">{formatSolarDate(proposal.meeting_date)} · {String(proposal.start_time).slice(0,5)} تا {String(proposal.end_time).slice(0,5)} · {proposal.location}</span></div>
              <Badge variant={proposal.status === 'ACCEPTED' ? 'default' : 'outline'}>{proposal.status === 'ACCEPTED' ? 'پذیرفته‌شده' : proposal.status === 'SUPERSEDED' ? 'منسوخ' : proposal.status === 'COUNTER_PROPOSED' ? 'پیشنهاد متقابل' : 'پیشنهاد'}</Badge>
            </div>)}
          </CardContent>
        </Card> : null}
      </RequestDetailLayout>
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title={`${confirmAction?.label || 'عملیات'} انجام شود؟`}
        description="این اقدام در تاریخچهٔ درخواست ثبت می‌شود و وضعیت گردش کار را تغییر می‌دهد."
        confirmLabel={confirmAction?.label || 'تأیید'}
        variant={confirmAction?.destructive ? 'destructive' : 'default'}
        onConfirm={async () => {
          if (!confirmAction) return
          const current = confirmAction
          return run(current.url, current.body)
        }}
      />
    </>
  )
}
