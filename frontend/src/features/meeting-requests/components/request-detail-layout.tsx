import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/amms/page-header'
import { Button } from '@/components/ui/button'
import { RequestStatusBadge } from './request-status-badge'
import { SchedulingStageBar } from '@/features/scheduling/components/scheduling-stage-bar'
import { requestReference } from '../lib/create-request-options'
import { RequestDetailSummary } from './request-detail-summary'
import { RequestTimelineCard } from './request-timeline-card'

type RequestDetailLayoutProps = {
  request: any
  purposeLabels: Record<string, string>
  priorityLabels: Record<string, string>
  actions: ReactNode
  children: ReactNode
}

export function RequestDetailLayout({ request, purposeLabels, priorityLabels, actions, children }: RequestDetailLayoutProps) {
  const status = request.status
  const participatingDirectorates = ['INTER_DIRECTORATE', 'MULTI_DIRECTORATE'].includes(request.flow_type)
  return (
    <div className="space-y-6" dir="rtl">
      <PageHeader
        eyebrow={requestReference(request)}
        title={request.subject || 'درخواست جلسه'}
        description={[request.requesting_unit?.name, purposeLabels[request.purpose]].filter(Boolean).join(' • ')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RequestStatusBadge status={status} />
            <Button asChild variant="outline" size="sm" className="text-xs font-semibold rounded-xl gap-1.5">
              <Link to="/meeting-requests"><ArrowRight className="size-3.5" />بازگشت به فهرست</Link>
            </Button>
          </div>
        }
      />
      <SchedulingStageBar status={status} participatingDirectorates={participatingDirectorates} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="min-w-0 space-y-6">
          <RequestDetailSummary request={request} purposeLabels={purposeLabels} priorityLabels={priorityLabels} />
          {children}
        </section>
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          {actions}
          <RequestTimelineCard actions={request.actions} />
        </aside>
      </div>
    </div>
  )
}
