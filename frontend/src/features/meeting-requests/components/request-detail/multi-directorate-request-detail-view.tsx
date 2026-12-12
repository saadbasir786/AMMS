import type { ReactNode } from 'react'
import { Building2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RequestDetailLayout } from '../request-detail-layout'
import { RequestParticipantsCard } from '../request-participants-card'

const reviewLabels: Record<string, string> = {
  PENDING_REVIEW: 'منتظر بررسی',
  UNDER_REVIEW: 'در حال بررسی',
  APPROVED: 'تأیید شده',
  REJECTED: 'رد شده',
  RETURNED_FOR_CLARIFICATION: 'برگشت جهت وضاحت',
}

type Any = any

export function MultiDirectorateRequestDetailView({
  request, requester, targets, actions, purposeLabels, priorityLabels,
}: {
  request: Any
  requester: Any
  targets: Any[]
  actions: ReactNode
  purposeLabels: Record<string, string>
  priorityLabels: Record<string, string>
}) {
  const proposedPeople = (request.nominations || []).filter((item: Any) => item.participant_stage === 'PROPOSED')

  return (
    <RequestDetailLayout
      request={request}
      purposeLabels={purposeLabels}
      priorityLabels={priorityLabels}
      actions={actions}
    >
      <RequestParticipantsCard participants={proposedPeople} />
      <Card className="rounded-2xl border border-border/70 shadow-xs">
        <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 p-4 sm:p-5">
          <CardTitle className="text-sm">بررسی درخواست به تفکیک ریاست</CardTitle>
          <Building2 className="size-5 text-muted-foreground" />
        </CardHeader>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><strong className="block text-sm">{requester?.unit?.name || 'ریاست درخواست‌کننده'}</strong><span className="text-xs text-muted-foreground">درخواست‌کننده</span></div>
            <Badge variant={request.requester_approved_at ? 'default' : 'outline'}>{request.requester_approved_at ? 'تأیید داخلی ثبت شده' : 'تأیید داخلی ثبت نشده'}</Badge>
          </div>
          {targets.map((row: Any) => {
            const unitId = Number(row.organizational_unit_id)
            const review = (request.unit_reviews || []).find((item: Any) => Number(item.organizational_unit_id) === unitId)
            return <div key={row.id || unitId} className="rounded-xl border p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div><strong className="block text-sm">{row.unit?.name || 'ریاست مقصد'}</strong>{review?.comment ? <p className="mt-2 text-xs text-muted-foreground">دلیل: {review.comment}</p> : null}</div>
                <Badge variant={review?.review_status === 'APPROVED' ? 'default' : review?.review_status === 'REJECTED' ? 'destructive' : 'outline'}>{reviewLabels[review?.review_status] || 'منتظر بررسی'}</Badge>
              </div>
            </div>
          })}
        </CardContent>
      </Card>
    </RequestDetailLayout>
  )
}
