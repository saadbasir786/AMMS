import type { ReactNode } from 'react'
import { CalendarDays, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RequestDetailLayout } from '../request-detail-layout'
import { RequestParticipantsCard } from '../request-participants-card'
import { formatSolarDate } from '@/lib/calendar-utils'

export function InterDirectorateRequestDetailView({
  request, requester, target, actions, purposeLabels, priorityLabels,
}: {
  request: any
  requester: any
  target: any
  actions: ReactNode
  purposeLabels: Record<string, string>
  priorityLabels: Record<string, string>
}) {
  const nominations = (request.nominations || []).filter((n: any) => n.participant_stage === 'FINAL')

  return (
    <RequestDetailLayout
      request={request}
      purposeLabels={purposeLabels}
      priorityLabels={priorityLabels}
      actions={actions}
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
  )
}
