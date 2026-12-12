import React, { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  RotateCw,
  AlertCircle,
  ShieldCheck,
  LockKeyhole
} from 'lucide-react'
import { PageHeader } from '@/components/amms/page-header'
import { StatusBadge } from '@/components/amms/status-badge'
import { MeetingLifecycleBar } from '../components/meeting-lifecycle-bar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/amms/confirm-dialog'
import { MultiCalendarDatePicker } from '@/components/ui/multi-calendar-date-picker'
import { TimePicker } from '@/components/ui/time-picker'
import { api, apiData } from '@/lib/api-client'
import { MeetingExceptionFormCard } from '../components/meeting-exception-form-card'
import { MeetingExceptionCaseCard } from '../components/meeting-exception-case-card'
import { WorkspacePagination } from '../components/workspace-pagination'
import { WorkspaceAuditCard } from '../components/workspace-audit-card'
import { exceptionCreatePayload } from '../lib/workspace-contracts'
import type { MeetingExceptionData, ExceptionCase, ExceptionCaseType } from '../types'
import { fetchMeetingActionCapabilities } from '../lib/meeting-capabilities'
import type { MeetingActionCapabilities } from '../types'
import { VersionInspector } from '../components/version-inspector'

export function MeetingExceptionsPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [data, setData] = useState<MeetingExceptionData | null>(null)
  const [capabilities, setCapabilities] = useState<MeetingActionCapabilities | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [actionsPage, setActionsPage] = useState(1)
  const [expandedCaseId, setExpandedCaseId] = useState<number | null>(null)
  const [editTarget, setEditTarget] = useState<ExceptionCase | null>(null)
  const [editReason, setEditReason] = useState('')
  const [decisionTarget, setDecisionTarget] = useState<{ kind: 'correction' | 'reject'; id: number; scope: 'case' | 'review' } | null>(null)
  const [decisionReason, setDecisionReason] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)

  // Modals state
  const [confirmApplyTarget, setConfirmApplyTarget] = useState<ExceptionCase | null>(null)
  const [resumeTarget, setResumeTarget] = useState<ExceptionCase | null>(null)
  const [resumeSchedule, setResumeSchedule] = useState({
    meeting_date: '',
    start_time: '09:00',
    end_time: '10:00',
    location: '',
  })
  const [withdrawTarget, setWithdrawTarget] = useState<ExceptionCase | null>(null)
  const [withdrawReason, setWithdrawReason] = useState('')

  const loadData = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [res, actionCapabilities] = await Promise.all([
        api.get(`/meetings/${id}/exceptions`, { params: { page, actions_page: actionsPage, per_page: 15 } }),
        fetchMeetingActionCapabilities(id),
      ])
      const loadedCases: ExceptionCase[] = res.data?.data || []
      setData(res.data)
      setExpandedCaseId((currentId) => {
        if (currentId !== null && loadedCases.some((item) => item.id === currentId)) return currentId

        const actionableCase = loadedCases.find((item) =>
          Object.values(item.action_capabilities || {}).some(Boolean) ||
          item.reviews?.some((review) => Object.values(review.action_capabilities || {}).some(Boolean))
        )

        return actionableCase?.id ?? loadedCases[0]?.id ?? null
      })
      setCapabilities(actionCapabilities)
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          'بارگذاری اطلاعات پرونده‌های استثنایی با خطا مواجه شد.'
      )
    } finally {
      setLoading(false)
    }
  }, [id, page, actionsPage])

  useEffect(() => {
    loadData()
  }, [loadData])

  const runCall = async (method: 'post' | 'put', url: string, body?: any) => {
    setBusy(true)
    setError(null)
    setDialogError(null)
    try {
      await api[method](url, body)
      await loadData()
      return true
    } catch (err: any) {
      const message = Object.values(err?.response?.data?.errors || {}).flat().join(' ') || err?.response?.data?.message || 'عملیات با خطا مواجه شد.'
      setError(message)
      setDialogError(message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleCreateCase = async (caseType: ExceptionCaseType, reason: string) => {
    if (!id) return false
    const saved = await runCall('post', `/meetings/${id}/exceptions`, exceptionCreatePayload(caseType, reason))
    if (saved) setPage(1)
    return saved
  }

  const handleAction = (kind: string, item: ExceptionCase) => {
    setDialogError(null)
    if (kind === 'edit') {
      setEditTarget(item)
      setEditReason(item.current_version?.reason || '')
      return
    }
    if (kind === 'reject') {
      setDecisionTarget({ kind: 'reject', id: item.id, scope: 'case' })
      setDecisionReason('')
      return
    }
    if (kind === 'submit') {
      runCall('post', `/meeting-exceptions/${item.id}/submit`)
    } else if (kind === 'apply') {
      setConfirmApplyTarget(item)
    } else if (kind === 'resume_modal') {
      setResumeTarget(item)
      setResumeSchedule({
        meeting_date: '',
        start_time: data?.meeting.current_schedule_version?.start_time.slice(0, 5) || '09:00',
        end_time: data?.meeting.current_schedule_version?.end_time.slice(0, 5) || '10:00',
        location: data?.meeting.current_schedule_version?.location || '',
      })
    } else if (kind === 'withdraw') {
      setWithdrawTarget(item)
      setWithdrawReason(item.current_version?.reason || '')
    }
  }

  const handleReviewAction = async (reviewId: number, actionType: 'acknowledge' | 'approve' | 'correction' | 'reject') => {
    if (actionType === 'correction' || actionType === 'reject') {
      setDecisionTarget({ kind: actionType, id: reviewId, scope: 'review' })
      setDecisionReason('')
      setDialogError(null)
      return
    }
    await runCall('post', `/meeting-exception-reviews/${reviewId}/${actionType}`)
  }

  const handleExecuteApply = async () => {
    if (!confirmApplyTarget) return
    return runCall('post', `/meeting-exceptions/${confirmApplyTarget.id}/apply`)
  }

  const handleExecuteResume = async () => {
    if (!resumeTarget) return
    if (!resumeSchedule.meeting_date || !resumeSchedule.start_time || !resumeSchedule.location) {
      setError('تاریخ، ساعت و محل زمان‌بندی جدید الزامی است.')
      return
    }
    if (await runCall('post', `/meeting-exceptions/${resumeTarget.id}/resume`, resumeSchedule)) setResumeTarget(null)
  }

  const handleExecuteWithdraw = async () => {
    if (!withdrawTarget) return
    if (!withdrawReason.trim()) {
      setError('ثبت دلیل پس‌گرفتن پرونده الزامی است.')
      return
    }
    const saved = await runCall('post', `/meeting-exceptions/${withdrawTarget.id}/withdraw`, {
      reason: withdrawReason,
    })
    if (saved) { setWithdrawTarget(null); setWithdrawReason('') }
  }

  const cases = data?.data || []
  const meeting = data?.meeting
  const canCreateCase = Boolean(
    data &&
    !data.active_case_exists &&
    capabilities?.exceptions.create === true &&
    ['SCHEDULED', 'POSTPONED', 'CANCELLED'].includes(meeting?.status || '')
  )

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <PageHeader
        eyebrow={meeting?.meeting_number || undefined}
        title="مدیریت وضعیت‌های استثنایی جلسه"
        description="تعویق، لغو، بازگشایی و تعیین زمان‌بندی جدید با حفظ کامل تاریخچه غیرقابل حذف"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {meeting?.status && <StatusBadge status={meeting.status} />}
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/meetings/${id}`)}
              className="text-xs font-semibold rounded-xl gap-1.5"
            >
              <ArrowRight className="size-3.5" />
              <span>بازگشت به جلسه</span>
            </Button>
          </div>
        }
      />

      {meeting && <MeetingLifecycleBar status={meeting.status} />}

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="rounded-2xl p-4">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs flex items-center justify-between gap-2">
            <span>{error}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              className="h-8 text-xs font-semibold gap-1.5 shrink-0"
            >
              <RotateCw className="size-3" />
              <span>تلاش مجدد</span>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <div className="h-44 rounded-2xl bg-card border border-border/70 animate-pulse" />
            <div className="h-64 rounded-2xl bg-card border border-border/70 animate-pulse" />
          </div>
          <div className="space-y-6">
            <div className="h-52 rounded-2xl bg-card border border-border/70 animate-pulse" />
          </div>
        </div>
      )}

      {/* Main Content */}
      {!loading && data && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* Meeting Baseline Summary Card */}
          <Card className="border border-border/70 shadow-xs lg:col-span-2 lg:row-start-1">
            <CardHeader className="p-4 sm:p-5 border-b border-border/60">
              <h3 className="text-xs sm:text-sm font-bold text-foreground">
                وضعیت و مبنای پرونده استثنایی
              </h3>
            </CardHeader>
            <CardContent className="p-4 sm:p-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border border-border/50">
                  <span className="text-[10px] text-muted-foreground block">شماره جلسه</span>
                  <strong className="text-xs font-bold text-foreground block mt-0.5 font-mono">
                    {meeting?.meeting_number || '—'}
                  </strong>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border border-border/50">
                  <span className="text-[10px] text-muted-foreground block">وضعیت فعلی</span>
                  <strong className="text-xs font-bold text-foreground block mt-0.5">
                    {meeting?.status ? <StatusBadge status={meeting.status} /> : '—'}
                  </strong>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border border-border/50">
                  <span className="text-[10px] text-muted-foreground block">نسخه زمان‌بندی</span>
                  <strong className="text-xs font-bold text-foreground block mt-0.5 font-mono">
                    نسخه {meeting?.current_schedule_version?.version_number || '—'}
                  </strong>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border border-border/50">
                  <span className="text-[10px] text-muted-foreground block">درخواست اصلی</span>
                  <strong className="text-xs font-bold text-foreground block mt-0.5">
                    {meeting?.request_status === 'CONVERTED_TO_MEETING' ? 'تبدیل‌شده به جلسه' : '—'}
                  </strong>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Main Column: existing cases */}
          <section className="order-last space-y-6 lg:col-start-1 lg:row-start-2 lg:order-none">
            {/* Active Exception Case Notice */}
            {data.active_case_exists ? (
              <Alert className="rounded-2xl border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                <AlertCircle className="size-4" />
                <AlertDescription className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <span>برای این جلسه یک پروندهٔ فعال وجود دارد. ادامهٔ کار را از همان پرونده پیگیری کنید.</span>
                  {page !== 1 && (
                    <Button variant="outline" size="sm" onClick={() => setPage(1)} className="shrink-0 rounded-xl">
                      نمایش پروندهٔ فعال
                    </Button>
                  )}
                </AlertDescription>
              </Alert>
            ) : null}

            {/* Existing Exception Cases */}
            <div className="space-y-4">
              {cases.map((c) => (
                <MeetingExceptionCaseCard
                  key={c.id}
                  item={c}
                  busy={busy}
                  expanded={expandedCaseId === c.id}
                  onToggle={() => setExpandedCaseId((currentId) => currentId === c.id ? null : c.id)}
                  onAction={handleAction}
                  onReviewAction={handleReviewAction}
                >
                  {capabilities?.exceptions.history && (
                    <VersionInspector
                      endpoint={`/meeting-exceptions/${c.id}/versions`}
                      domain="exception"
                      currentVersionId={c.current_version?.id}
                      triggerPlacement="inline"
                      triggerLabel="تاریخچه نسخه‌ها"
                    />
                  )}
                </MeetingExceptionCaseCard>
              ))}
            </div>
            <WorkspacePagination meta={data.meta} onChange={setPage} busy={busy || loading} />
          </section>

          {/* Sidebar Column */}
          <aside className="order-first space-y-6 lg:sticky lg:top-6 lg:self-start lg:col-start-2 lg:row-start-2 lg:order-none">
            {canCreateCase && (
              <MeetingExceptionFormCard
                busy={busy}
                canCreate={capabilities?.exceptions.create === true}
                meetingStatus={meeting?.status}
                onCreateCase={handleCreateCase}
              />
            )}

            {capabilities?.exceptions.history && (
              <WorkspaceAuditCard
                actions={data.actions}
                meta={data.actions_meta}
                onPageChange={setActionsPage}
                busy={busy || loading}
              />
            )}

            {/* Audit & Preservation Notice */}
            <Card className="border border-border/70 shadow-xs">
              <CardHeader className="p-4 sm:p-5 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <LockKeyhole className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-foreground">
                      حفاظت از تاریخچه و اسناد
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      حفظ جامعیت سوابق و عدم امکان حذف اطلاعات
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 text-xs text-muted-foreground leading-relaxed">
                تمامی پرونده‌ها، نسخه‌های ارسال‌شده، تاریخچه زمان‌بندی و فهرست اعضا در سیستم به صورت تغییرناپذیر ثبت می‌شوند و با تعویق یا لغو جلسه، سوابق قبلی هرگز پاک نخواهند شد.
              </CardContent>
            </Card>

            {/* Exception Cases Overview */}
            <Card className="border border-border/70 shadow-xs">
              <CardHeader className="p-4 sm:p-5 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <ShieldCheck className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-foreground">
                      نمای کلی پرونده‌ها
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      وضعیت پرونده‌های مربوط به این جلسه
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-3">
                <div className="rounded-xl border border-border/50 bg-slate-50/70 p-3 dark:bg-slate-900/40">
                  <span className="block text-[10px] text-muted-foreground">مجموع پرونده‌های ثبت‌شده</span>
                  <strong className="mt-1 block text-lg font-bold text-foreground">
                    {data.meta?.total ?? cases.length}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">پرونده فعال</span>
                  <Badge variant={data.active_case_exists ? 'default' : 'outline'}>
                    {data.active_case_exists ? 'در جریان' : 'وجود ندارد'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      )}

      {/* Confirm Apply Dialog */}
      <ConfirmDialog
        open={!!confirmApplyTarget}
        onOpenChange={(open) => !open && setConfirmApplyTarget(null)}
        title="اجرای تصمیم پرونده استثنایی تأیید شود؟"
        description="با اجرای این تصمیم، وضعیت رسمی جلسه و سوابق مربوط به آن به‌روزرسانی می‌شود."
        confirmLabel="تأیید و اجرای تصمیم"
        onConfirm={handleExecuteApply}
      >
        {dialogError && <Alert variant="destructive"><AlertDescription>{dialogError}</AlertDescription></Alert>}
      </ConfirmDialog>

      <Dialog open={!!editTarget || !!decisionTarget} onOpenChange={(open) => { if (!open && !busy) { setEditTarget(null); setDecisionTarget(null) } }}>
        <DialogContent dir="rtl" className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editTarget ? 'اصلاح دلیل پرونده' : decisionTarget?.kind === 'correction' ? 'برگشت پرونده جهت اصلاح' : 'رد پرونده استثنایی'}</DialogTitle>
            <DialogDescription>دلیل رسمی را درج کنید. سوابق نسخه‌های قبلی حفظ می‌شود.</DialogDescription>
          </DialogHeader>
          {dialogError && <Alert variant="destructive"><AlertDescription>{dialogError}</AlertDescription></Alert>}
          <Textarea aria-label="دلیل رسمی" rows={4} disabled={busy} value={editTarget ? editReason : decisionReason}
            onChange={(event) => editTarget ? setEditReason(event.target.value) : setDecisionReason(event.target.value)} />
          <DialogFooter>
            <Button disabled={busy || (editTarget ? editReason : decisionReason).trim().length < 3} onClick={async () => {
              let saved = false
              if (editTarget) {
                saved = await runCall('put', `/meeting-exceptions/${editTarget.id}/draft`, {
                  reason: editReason,
                  administrative_note: editTarget.current_version?.administrative_note,
                  proposed_resume_date: editTarget.current_version?.proposed_resume_date,
                  replacement_expected: editTarget.case_type === 'RESUMPTION',
                })
              } else if (decisionTarget) {
                const prefix = decisionTarget.scope === 'review' ? 'meeting-exception-reviews' : 'meeting-exceptions'
                saved = await runCall('post', `/${prefix}/${decisionTarget.id}/${decisionTarget.kind}`, { reason: decisionReason })
              }
              if (saved) { setEditTarget(null); setDecisionTarget(null) }
            }}>{busy ? 'در حال ثبت…' : editTarget ? 'ذخیرهٔ اصلاحات' : 'تأیید و ثبت تصمیم'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resume Modal */}
      <Dialog open={!!resumeTarget} onOpenChange={(open) => !open && setResumeTarget(null)}>
        <DialogContent dir="rtl" className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              تعیین زمان جدید و فعال‌سازی مجدد جلسه
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              تنظیم مشخصات زمان و مکان جدید جهت احیای جلسه لغوشده یا معوق
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            {dialogError && <Alert variant="destructive"><AlertDescription>{dialogError}</AlertDescription></Alert>}
            <div className="space-y-1.5">
              <label className="font-bold text-foreground block">تاریخ جلسه جدید</label>
              <MultiCalendarDatePicker
                value={resumeSchedule.meeting_date}
                onChange={(iso) => setResumeSchedule({ ...resumeSchedule, meeting_date: iso })}
                placeholder="انتخاب تاریخ جدید جلسه..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">ساعت آغاز</label>
                <TimePicker
                  value={resumeSchedule.start_time}
                  onChange={(time) => setResumeSchedule({ ...resumeSchedule, start_time: time })}
                  className="h-9.5 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">ساعت پایان</label>
                <TimePicker
                  value={resumeSchedule.end_time}
                  onChange={(time) => setResumeSchedule({ ...resumeSchedule, end_time: time })}
                  className="h-9.5 text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-foreground block">محل برگزاری جلسه</label>
              <Input
                value={resumeSchedule.location}
                onChange={(e) => setResumeSchedule({ ...resumeSchedule, location: e.target.value })}
                placeholder="اتاق کنفرانس، تالار جلسات، یا..."
                className="h-9.5 text-xs rounded-xl"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              disabled={busy}
              onClick={handleExecuteResume}
              className="h-8.5 text-xs font-semibold rounded-xl bg-primary hover:bg-primary/90 text-white"
            >
              ثبت و فعال‌سازی مجدد
            </Button>
            <Button
              variant="outline"
              onClick={() => setResumeTarget(null)}
              className="h-8.5 text-xs font-semibold rounded-xl"
            >
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdraw Modal */}
      <Dialog open={!!withdrawTarget} onOpenChange={(open) => !open && setWithdrawTarget(null)}>
        <DialogContent dir="rtl" className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              پس‌گرفتن پرونده استثنایی (#{withdrawTarget?.id})
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              ثبت دلیل پس‌گرفتن پرونده و توقف فرآیند بررسی
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            {dialogError && <Alert variant="destructive"><AlertDescription>{dialogError}</AlertDescription></Alert>}
            <div className="space-y-1.5">
              <label className="font-bold text-foreground block">دلیل پس‌گرفتن پرونده</label>
              <Textarea
                rows={3}
                value={withdrawReason}
                onChange={(e) => setWithdrawReason(e.target.value)}
                placeholder="علت انصراف از ادامه این پرونده..."
                className="text-xs rounded-xl"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              disabled={busy || !withdrawReason.trim()}
              onClick={handleExecuteWithdraw}
              className="h-8.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
            >
              پس‌گرفتن پرونده
            </Button>
            <Button
              variant="outline"
              onClick={() => setWithdrawTarget(null)}
              className="h-8.5 text-xs font-semibold rounded-xl"
            >
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
