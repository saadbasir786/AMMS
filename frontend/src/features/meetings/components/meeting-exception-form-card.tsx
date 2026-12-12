import React, { useState } from 'react'
import { AlertTriangle, CalendarClock, Send } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import type { ExceptionCaseType } from '../types'

type MeetingExceptionFormCardProps = {
  busy: boolean
  canCreate?: boolean
  meetingStatus?: string
  onCreateCase: (caseType: ExceptionCaseType, reason: string) => Promise<boolean>
}

export function MeetingExceptionFormCard({
  busy,
  canCreate = false,
  meetingStatus,
  onCreateCase,
}: MeetingExceptionFormCardProps) {
  const [caseType, setCaseType] = useState<ExceptionCaseType>(meetingStatus === 'POSTPONED' ? 'RESUMPTION' : meetingStatus === 'CANCELLED' ? 'REOPENING' : 'POSTPONEMENT')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!reason.trim()) {
      setError('ثبت دلیل اداری و رسمی پرونده الزامی است.')
      return
    }
    setError(null)
    if (await onCreateCase(caseType, reason)) {
      setReason('')
    }
  }

  if (!canCreate || !['SCHEDULED', 'POSTPONED', 'CANCELLED'].includes(meetingStatus || '')) return null

  return (
    <Card className="border border-border/70 shadow-xs" dir="rtl">
      <CardHeader className="border-b border-border/60 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="block text-[11px] font-semibold text-muted-foreground">
              ثبت پرونده جدید وضعیت استثنایی
            </span>
            <h3 className="text-sm font-bold text-foreground">
              درخواست اقدام استثنایی برای جلسه
            </h3>
          </div>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarClock className="size-4" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSubmit()
          }}
        >
          {error && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5 text-xs">
            <label htmlFor="exception-case-type" className="block text-xs font-bold text-foreground">
              نوع اقدام یا پرونده استثنایی
            </label>
            <select
              id="exception-case-type"
              value={caseType}
              onChange={(event) => setCaseType(event.target.value as ExceptionCaseType)}
              className="h-9.5 w-full rounded-xl border border-border/70 bg-card px-3 text-xs"
              disabled={busy}
            >
              {meetingStatus === 'SCHEDULED' && <option value="POSTPONEMENT">تعویق جلسه (به دلیل شرایط پیش‌بینی‌نشده)</option>}
              {['SCHEDULED', 'POSTPONED'].includes(meetingStatus || '') && <option value="CANCELLATION">لغو کامل جلسه</option>}
              {meetingStatus === 'CANCELLED' && <option value="REOPENING">بازگشایی جلسه لغوشده</option>}
              {meetingStatus === 'POSTPONED' && <option value="RESUMPTION">تعیین زمان جدید و فعال‌سازی مجدد جلسه</option>}
            </select>
          </div>

          <div className="space-y-1.5 text-xs">
            <label htmlFor="exception-case-reason" className="block text-xs font-bold text-foreground">
              دلیل اداری و رسمی
            </label>
            <Textarea
              id="exception-case-reason"
              rows={4}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="شرح دقیق اداری و ضرورت اقدام استثنایی را درج نمایید..."
              className="rounded-xl text-xs"
              disabled={busy}
            />
          </div>

          {caseType === 'POSTPONEMENT' && (
            <Alert className="rounded-xl p-3">
              <AlertTriangle className="size-4" />
              <AlertDescription className="text-[11px] text-muted-foreground">
                چنانچه تاریخ جدید از قبل مشخص است، توصیه می‌شود از فضای «تغییر و مذاکره زمان جلسه» استفاده نمایید.
              </AlertDescription>
            </Alert>
          )}

          <div className="border-t border-border/50 pt-3">
            <Button
              type="submit"
              disabled={busy}
              className="h-9.5 w-full gap-2 rounded-xl bg-primary text-xs font-semibold text-white shadow-xs hover:bg-primary/90"
            >
              <Send className="size-3.5" />
              <span>{busy ? 'در حال ایجاد…' : 'ایجاد پرونده اقدام استثنایی'}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
