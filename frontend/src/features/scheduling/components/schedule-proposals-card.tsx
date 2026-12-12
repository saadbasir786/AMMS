import React, { useState } from 'react'
import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  Pencil,
  Plus,
  Send,
  Sparkles
} from 'lucide-react'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { MultiCalendarDatePicker } from '@/components/ui/multi-calendar-date-picker'
import { TimePicker } from '@/components/ui/time-picker'
import { formatSolarDate } from '@/lib/calendar-utils'
import {
  initialProposal, proposalEndTime, proposalProblem, replyProposal,
  type InitialSchedule, type ProposalDraft, type ScheduleProposal,
} from '../lib/bilateral-proposal'

type ScheduleProposalsCardProps = {
  proposals: ScheduleProposal[]
  bilateralRequest?: InitialSchedule
  venueLookupFailed?: boolean
  canPropose: boolean
  canAccept: boolean
  canAcceptFromUnit?: (proposerId?: number) => boolean
  userUnitId?: number
  units?: Array<{ id: number; name: string; organizational_unit_id?: number }>
  venues?: Array<{ id: number; name: string; location_details?: string | null }>
  busy: boolean
  onPropose: (data: ProposalDraft) => Promise<boolean>
  onAccept: (proposalId: number) => Promise<void>
}

export function ScheduleProposalsCard({
  proposals,
  bilateralRequest,
  venueLookupFailed,
  canPropose,
  canAccept,
  canAcceptFromUnit,
  userUnitId,
  units = [],
  busy,
  onPropose,
  onAccept,
  venues = [],
}: ScheduleProposalsCardProps) {
  const initial = bilateralRequest && proposals.length === 0 ? initialProposal(bilateralRequest, venues) : null
  const canSendInitial = initial && canPropose && units.some(unit => Number(unit.id) === initial.proposed_by_unit_id)
  const initialProblem = initial ? proposalProblem(initial, venues) : ''
  const checkLocation = venueLookupFailed && initial?.venue_type === 'EXTERNAL_LOCATION' && !!initial.location
  const active = proposals.find(p => p.status === 'PROPOSED' || p.status === 'COUNTER_PROPOSED')
  const opposite = units.find(unit => Number(unit.id) !== Number(active?.proposed_by_unit_id))
  const replyUnit = opposite ?? units[0]
  const isCounter = !!(bilateralRequest && active && opposite)
  const [showForm, setShowForm] = useState(Boolean(canSendInitial && (initialProblem || checkLocation)))
  const [formData, setFormData] = useState<ProposalDraft>(() => initial ?? {
    proposed_by_unit_id: userUnitId || (units[0]?.id ?? ''),
    meeting_date: '',
    start_time: '09:00',
    end_time: '10:00',
    location: '',
    venue_type: 'EXTERNAL_LOCATION',
    venue_id: null,
    comment: '',
  })
  const problem = bilateralRequest ? proposalProblem(formData, venues) : ''
  const openEditor = (values: ProposalDraft) => {
    setFormData(values)
    setShowForm(true)
  }
  const changeStartTime = (start_time: string) => {
    const duration = bilateralRequest?.estimated_duration_minutes
    const useEstimate = initial && (!formData.end_time || formData.end_time === proposalEndTime(formData.start_time, duration))
    setFormData({ ...formData, start_time, end_time: useEstimate ? proposalEndTime(start_time, duration) : formData.end_time })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || !canPropose || problem || !formData.meeting_date || !formData.start_time) return
    if (await onPropose(formData)) setShowForm(false)
  }

  return (
    <Card className="rounded-2xl border border-border/70 shadow-xs overflow-hidden" dir="rtl">
      <CardHeader className="p-4 sm:p-5 border-b border-border/60 flex flex-row flex-wrap gap-3 items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            <span>{initial ? 'پیشنهاد اولیهٔ ریاست درخواست‌کننده' : 'تاریخچه و مذاکرهٔ پیشنهادهای زمان‌بندی'}</span>
          </h3>
          <p className="text-[11px] text-muted-foreground">
            {initial
              ? canSendInitial ? 'زمان و محل ثبت‌شده در درخواست را بررسی و برای ریاست مقصد ارسال کنید.'
                : 'در انتظار ارسال پیشنهاد رسمی از سوی ریاست درخواست‌کننده'
              : 'پیشنهادهای ثبت‌شده توسط طرفین جلسه به ترتیب تاریخی و با حفظ سوابق'}
          </p>
        </div>

        {!bilateralRequest && canPropose && !showForm && (
          <Button
            size="sm"
            onClick={() => setShowForm(true)}
            className="h-8 text-xs font-semibold rounded-xl gap-1.5 bg-primary hover:bg-primary/90 text-white shadow-xs"
          >
            <Plus className="size-3.5" />
            <span>ثبت پیشنهاد زمان جدید</span>
          </Button>
        )}
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        {initial && (
          <div className="space-y-4">
            <dl className="grid gap-3 rounded-xl border border-border/60 bg-muted/30 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['تاریخ جلسه', initial.meeting_date ? formatSolarDate(initial.meeting_date) : 'تعیین نشده'],
                ['ساعت آغاز', initial.start_time],
                ['ساعت پایان', initial.end_time],
                ['مدت جلسه', bilateralRequest?.estimated_duration_minutes ? `${bilateralRequest.estimated_duration_minutes} دقیقه` : ''],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="mt-1.5 font-semibold">{value || 'تعیین نشده'}</dd>
                </div>
              ))}
              <div className="col-span-full border-t border-border/60 pt-3">
                <dt className="text-muted-foreground">محل جلسه</dt>
                <dd className="mt-1.5 break-words font-semibold">{initial.location || 'تعیین نشده'}</dd>
              </div>
            </dl>
            {canSendInitial && !showForm && (
              <div className="flex flex-wrap gap-2">
                {!initialProblem && !checkLocation && (
                  <Button type="button" disabled={busy} onClick={() => onPropose(initial)}>
                    <Send className="size-4" />ارسال همین پیشنهاد
                  </Button>
                )}
                <Button type="button" disabled={busy} variant={initialProblem || checkLocation ? 'default' : 'outline'}
                  onClick={() => openEditor(initial)}>
                  <Pencil className="size-4" />{initialProblem ? 'تکمیل پیشنهاد' : 'اصلاح پیشنهاد'}
                </Button>
              </div>
            )}
          </div>
        )}
        {/* Proposal Creation Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-primary/30 space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-border/50 pb-2">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-primary" />
                <span>{isCounter ? 'پیشنهاد متقابل زمان و محل جلسه' : bilateralRequest ? 'تنظیم زمان و محل پیشنهادی' : 'ثبت پیشنهاد جدید تاریخ، ساعت و مکان'}</span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowForm(false)}
                className="text-[11px] text-muted-foreground hover:text-foreground"
              >
                انصراف
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {!bilateralRequest && units.length > 1 && (
                <div className="space-y-1.5">
                  <label className="font-bold text-foreground block">ریاست پیشنهاددهنده</label>
                  <select
                    value={formData.proposed_by_unit_id}
                    onChange={(e) =>
                      setFormData({ ...formData, proposed_by_unit_id: Number(e.target.value) })
                    }
                    className="w-full h-9 text-xs rounded-xl border border-border/70 bg-card px-2.5"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">تاریخ پیشنهادی</label>
                <MultiCalendarDatePicker
                  value={formData.meeting_date}
                  onChange={(iso) => setFormData({ ...formData, meeting_date: iso })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">ساعت آغاز</label>
                <TimePicker
                  value={formData.start_time}
                  onChange={changeStartTime}
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">ساعت پایان</label>
                <TimePicker
                  value={formData.end_time}
                  placeholder="انتخاب ساعت پایان..."
                  onChange={(t) => setFormData({ ...formData, end_time: t })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">محل پیشنهادی جلسه</label>
                <div className="space-y-1.5">
                  <select aria-label="نوع محل جلسه" value={formData.venue_type} onChange={(e) => setFormData({
                    ...formData, venue_type: e.target.value, venue_id: null,
                    location: formData.venue_type === 'INTERNAL_VENUE' || e.target.value === 'INTERNAL_VENUE' ? '' : formData.location,
                  })} className="w-full h-9 text-xs rounded-xl border border-border/70 bg-card px-2.5">
                    <option value="INTERNAL_VENUE">محل داخلی مدیریت‌شده</option>
                    <option value="EXTERNAL_LOCATION">محل خارج از اداره</option>
                    <option value="ONLINE">جلسه آنلاین</option>
                  </select>
                  {formData.venue_type === 'INTERNAL_VENUE' ? (
                    <select aria-label="محل داخلی" value={formData.venue_id || ''} onChange={(e) => setFormData({ ...formData, venue_id: e.target.value ? Number(e.target.value) : null, location: '' })} className="w-full h-9 text-xs rounded-xl border border-border/70 bg-card px-2.5">
                      <option value="">انتخاب محل داخلی</option>
                      {venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}
                    </select>
                  ) : (
                    <Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} placeholder="آدرس یا پیوند جلسه آنلاین" className="h-9 text-xs rounded-xl" />
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-foreground block">توضیحات و یادداشت</label>
                <Input
                  value={formData.comment}
                  onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
                  placeholder="دلایل انتخاب زمان یا شرایط جلسه..."
                  className="h-9 text-xs rounded-xl"
                />
              </div>
            </div>

            {checkLocation && <p role="status" className="text-xs text-amber-700 dark:text-amber-400">
              فهرست محل‌های داخلی بارگذاری نشد. اگر محل جلسه داخلی است، پیش از ارسال وضعیت را تازه کنید.
            </p>}
            {problem && <p role="status" className="text-xs text-amber-700 dark:text-amber-400">{problem}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="submit"
                disabled={busy || !!problem || !formData.meeting_date || !formData.start_time || (formData.venue_type === 'INTERNAL_VENUE' ? !formData.venue_id : !formData.location)}
                size="sm"
                className="h-8.5 text-xs font-semibold rounded-xl gap-1.5 bg-primary hover:bg-primary/90 text-white"
              >
                <Send className="size-3" />
                <span>{isCounter ? 'ارسال پیشنهاد متقابل' : 'ارسال پیشنهاد'}</span>
              </Button>
            </div>
          </form>
        )}

        {/* Proposals List */}
        {initial ? null : proposals.length === 0 ? (
          <div className="text-center py-8 text-xs text-muted-foreground">
            هنوز پیشنهاد زمان‌بندی برای این جلسه ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-2.5">
            {proposals.map((p) => {
              const isAccepted = p.status === 'ACCEPTED'
              const isSuperseded = p.status === 'SUPERSEDED'
              const actionable = bilateralRequest ? active?.id === p.id && !showForm : !isAccepted && !isSuperseded
              const accept = actionable && canAccept && (!canAcceptFromUnit || canAcceptFromUnit(p.proposed_by_unit_id))
              const reply = bilateralRequest && actionable && canPropose && replyUnit

              return (
                <div
                  key={p.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border text-xs transition-colors ${
                    isAccepted
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-900'
                      : isSuperseded
                      ? 'bg-slate-50/50 dark:bg-slate-900/20 border-border/40 opacity-70'
                      : 'bg-card border-border/70 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`size-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isAccepted
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-primary/10 text-primary'
                      }`}
                    >
                      <Clock3 className="size-4" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <strong className="text-xs font-bold text-foreground">
                          {p.proposed_by_unit?.name || 'پیشنهاد زمان‌بندی'}
                        </strong>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold ${
                            isAccepted
                              ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border-emerald-300'
                              : isSuperseded
                              ? 'bg-slate-100 text-muted-foreground border-slate-200'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}
                        >
                          {isAccepted
                            ? 'پذیرفته‌شده'
                            : isSuperseded
                            ? 'منسوخ'
                            : p.status === 'COUNTER_PROPOSED'
                            ? 'پیشنهاد متقابل'
                            : 'پیشنهاد فعال'}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground font-mono text-[11px]">
                        <span>📅 {formatSolarDate(p.meeting_date)}</span>
                        <span>⏰ {p.start_time?.slice(0, 5)} {p.end_time ? `تا ${p.end_time.slice(0, 5)}` : ''}</span>
                        {p.location && <span className="break-all">📍 {p.location}</span>}
                      </div>

                      {p.comment && (
                        <p className="text-[11px] text-muted-foreground/90 pt-0.5 break-words">
                          {p.comment}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  {(accept || reply) && (
                    <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                      {accept && (
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() => onAccept(p.id)}
                          className="h-8 text-xs font-semibold rounded-xl gap-1.5 bg-none bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>{bilateralRequest ? 'پذیرش زمان و محل' : 'پذیرش این زمان'}</span>
                        </Button>
                      )}
                      {reply && (
                        <Button size="sm" variant="outline" disabled={busy}
                          onClick={() => openEditor(replyProposal(p, reply.id))}>
                          <Pencil className="size-3.5" />
                          {isCounter ? 'پیشنهاد متقابل' : 'اصلاح و ارسال دوباره'}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
