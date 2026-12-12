import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  RotateCw,
  AlertCircle,
  Save
} from 'lucide-react'
import { PageHeader } from '@/components/amms/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { MultiCalendarDatePicker } from '@/components/ui/multi-calendar-date-picker'
import { TimePicker } from '@/components/ui/time-picker'
import { api, apiData } from '@/lib/api-client'
import { fetchAllPages } from '@/lib/fetch-all-pages'
import { ProposedParticipantsCard } from '../components/proposed-participants-card'
import { TargetDirectoratesField } from '../components/target-directorates-field'
import { participatingEmployees } from '../lib/participating-employees'
import { RequestActionsPanel } from '../components/request-actions-panel'
import { RequestReturnNotice } from '../components/request-return-notice'
import { interDirectorateReturn } from '../lib/inter-directorate-return'
import { requestReference } from '../lib/create-request-options'
import { fetchMeetingRequestActionCapabilities } from '../lib/request-capabilities'
import { ProposedLocationField, type ActiveVenueOption } from '../components/proposed-location-field'
import { SchedulingStageBar } from '@/features/scheduling/components/scheduling-stage-bar'
import type { OrganizationalUnit, EmployeeItem } from '../types'

type EditRequestPageProps = {
  purposeLabels?: Record<string, string>
  priorityLabels?: Record<string, string>
}

type RequestParticipant = {
  participant_type: string
  employee_id: number
  employee?: { id: number } | null
}

function proposedParticipantIds(participants?: RequestParticipant[] | null) {
  return (participants ?? [])
    .filter((participant) => participant.participant_type === 'PROPOSED')
    .map((participant) => Number(participant.employee?.id ?? participant.employee_id))
}

export function EditRequestPage({
  purposeLabels = {
    COORDINATION: 'هماهنگی',
    DECISION: 'تصمیم‌گیری',
    CONSULTATION: 'مشورت',
    REPORTING: 'گزارش‌دهی',
    APPROVAL: 'تأیید',
    FOLLOW_UP: 'پیگیری',
    OTHER: 'سایر',
  },
  priorityLabels = {
    NORMAL: 'عادی',
    HIGH: 'بلند',
    URGENT: 'عاجل',
  },
}: EditRequestPageProps) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [request, setRequest] = useState<any>(null)
  const [units, setUnits] = useState<OrganizationalUnit[]>([])
  const [employees, setEmployees] = useState<EmployeeItem[]>([])
  const [venues, setVenues] = useState<ActiveVenueOption[]>([])
  const [targetIds, setTargetIds] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [canSendBilateral, setCanSendBilateral] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    subject: '',
    purpose: 'COORDINATION',
    description: '',
    priority: 'NORMAL',
    preferred_date: '',
    preferred_start_time: '09:00',
    estimated_duration_minutes: 60 as number | '',
    proposed_location: '',
    participant_ids: [] as number[],
  })

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    setError(null)
    setRequest(null)
    setCanSendBilateral(false)

    async function loadForm(requestId: string) {
      try {
        const r = apiData(await api.get(`/meeting-requests/${requestId}`))
        if (!active) return
        const isInterDirectorate = r.flow_type === 'INTER_DIRECTORATE'
        const isMultiDirectorate = r.flow_type === 'MULTI_DIRECTORATE'
        const hasDestinations = isInterDirectorate || isMultiDirectorate
        if (hasDestinations) {
          const capabilities = await fetchMeetingRequestActionCapabilities(requestId)
          if (!active) return
          if (!capabilities?.edit || (isMultiDirectorate && r.status !== 'DRAFT')) {
            setError('ویرایش این درخواست برای شما در دسترس نیست.')
            return
          }
          if (isInterDirectorate) {
            setCanSendBilateral(r.status === 'DRAFT' ? capabilities.submit : capabilities.resubmit)
          }
        }

        const [unitsRes, empRes, venueRes] = await Promise.all([
          api.get('/organizational-units'),
          fetchAllPages<EmployeeItem>('/employees'),
          fetchAllPages<ActiveVenueOption>('/meeting-venues').catch(() => []),
        ])
        if (!active) return
        setRequest(r)
        setUnits(apiData(unitsRes) || [])
        setEmployees(empRes)
        setVenues(venueRes)
        setTargetIds((r.units || [])
          .filter((unit: { role: string }) => unit.role === 'TARGET')
          .map((unit: { organizational_unit_id: number }) => Number(unit.organizational_unit_id)))
        setForm({
          subject: r.subject || '',
          purpose: r.purpose || 'COORDINATION',
          description: r.description || '',
          priority: r.priority || 'NORMAL',
          preferred_date: r.preferred_date ? r.preferred_date.slice(0, 10) : '',
          preferred_start_time: r.preferred_start_time?.slice(0, 5) ?? (hasDestinations ? '' : '09:00'),
          estimated_duration_minutes: r.estimated_duration_minutes ?? (hasDestinations ? '' : 60),
          proposed_location: r.proposed_location || '',
          participant_ids: proposedParticipantIds(r.participants),
        })
      } catch (err: any) {
        if (active) setError(err?.response?.data?.message || 'بارگذاری اطلاعات درخواست با خطا مواجه شد.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadForm(id)
    return () => { active = false }
  }, [id])

  const isInterDirectorate = request?.flow_type === 'INTER_DIRECTORATE'
  const isMultiDirectorate = request?.flow_type === 'MULTI_DIRECTORATE'
  const hasDestinations = isInterDirectorate || isMultiDirectorate
  const returned = interDirectorateReturn(request)
  const requiresReapproval = returned && request.status === 'RETURNED_BY_TARGET'
    && (form.subject.trim() !== request.subject || form.purpose !== request.purpose)
  const showSendAction = !hasDestinations || (canSendBilateral && !requiresReapproval)
  const saveLabel = requiresReapproval
    ? 'ذخیره و ارسال برای تأیید مجدد رئیس ریاست درخواست‌کننده'
    : returned
    ? 'ذخیره تغییرات'
    : 'ذخیره تغییرات پیش‌نویس'
  const requesterUnitId = Number(request?.requesting_unit_id)
  const selectableEmployees = useMemo(
    () => participatingEmployees(employees, units, requesterUnitId, hasDestinations ? targetIds : []),
    [employees, units, requesterUnitId, hasDestinations, targetIds],
  )

  const changeTargets = (ids: number[]) => {
    const eligible = participatingEmployees(employees, units, requesterUnitId, ids)
    const eligibleIds = new Set(eligible.map(employee => employee.id))
    setTargetIds(ids)
    setForm(previous => ({
      ...previous,
      participant_ids: previous.participant_ids.filter(id => eligibleIds.has(id)),
    }))
  }

  const handleSave = async (submitForReview: boolean = false) => {
    if (!id || !request || busy) return
    if (!form.subject.trim()) {
      setError('عنوان یا موضوع جلسه الزامی است.')
      return
    }
    if (isMultiDirectorate && targetIds.length < 2) {
      setError('برای جلسهٔ چندریاستی حداقل دو ریاست مقصد انتخاب کنید.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { participant_ids, ...fields } = form
      const initialParticipantIds = proposedParticipantIds(request.participants)
      const participantsChanged = participant_ids.length !== initialParticipantIds.length
        || participant_ids.some((id) => !initialParticipantIds.includes(id))
      const endpoint = isMultiDirectorate ? `/meeting-requests/${id}/multi` : `/meeting-requests/${id}`
      const saved = apiData(await api.put(endpoint, {
        ...fields,
        ...(isMultiDirectorate ? { target_unit_ids: targetIds } : {}),
        preferred_date: fields.preferred_date || null,
        preferred_start_time: fields.preferred_start_time || null,
        estimated_duration_minutes: fields.estimated_duration_minutes === '' ? null : fields.estimated_duration_minutes,
        ...(!hasDestinations || participantsChanged ? { participant_ids } : {}),
      }))

      // A material correction after a target return already starts requester reapproval.
      if (submitForReview && showSendAction && saved.status === request.status) {
        const action = returned?.endpoint ?? (isInterDirectorate ? 'submit-inter-directorate' : 'submit')
        try {
          await api.post(`/meeting-requests/${id}/${action}`)
        } catch {
          setRequest(saved)
          setError('تغییرات ذخیره شد. وضعیت ارسال را در صفحهٔ درخواست بررسی کنید.')
          return
        }
      }
      navigate(`/meeting-requests/${id}`)
    } catch (err: any) {
      setError(err?.response?.data?.message || 'ذخیره تغییرات با خطا مواجه شد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <PageHeader
        eyebrow={request ? requestReference(request) : undefined}
        title="ویرایش و اصلاح درخواست جلسه"
        description="اصلاح مشخصات اداری، زمان پیشنهادی، محل برگزاری و فهرست اشتراک‌کنندگان پیشنهادی"
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/meeting-requests/${id}`)}
            className="text-xs font-semibold rounded-xl gap-1.5"
          >
            <ArrowRight className="size-3.5" />
            <span>بازگشت به درخواست</span>
          </Button>
        }
      />

      {(request?.flow_type === 'INTERNAL_DIRECTORATE' || hasDestinations) && (
        <SchedulingStageBar status={request.status} participatingDirectorates={hasDestinations} />
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="rounded-2xl p-4">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs flex items-center justify-between gap-2">
            <span>{error}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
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
          <div className="h-96 rounded-2xl bg-card border border-border/70 animate-pulse" />
          <div className="h-64 rounded-2xl bg-card border border-border/70 animate-pulse" />
        </div>
      )}

      {/* Form Content */}
      {!loading && request && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* Main Column */}
          <section className="space-y-6">
            <Card className="border border-border/70 shadow-xs">
              <CardHeader className="p-4 sm:p-5 border-b border-border/60">
                <h3 className="text-xs sm:text-sm font-bold text-foreground">
                  مشخصات اصلی جلسه
                </h3>
              </CardHeader>

              <CardContent className="p-4 sm:p-5 space-y-4 text-xs">
                {isMultiDirectorate && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label className="font-bold text-foreground block">ریاست درخواست‌کننده</label>
                      <Input readOnly value={request.requesting_unit?.name || ''} className="h-9.5 text-xs rounded-xl bg-muted" />
                    </div>
                    <TargetDirectoratesField units={units} requesterId={requesterUnitId} value={targetIds} onChange={changeTargets} />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="font-bold text-foreground block">
                    عنوان و موضوع جلسه <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="h-9.5 text-xs rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="font-bold text-foreground block">هدف جلسه</label>
                    <select
                      value={form.purpose}
                      onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                      className="w-full h-9.5 text-xs rounded-xl border border-border/70 bg-card px-3"
                    >
                      {Object.entries(purposeLabels).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-foreground block">اولویت اداری</label>
                    <select
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                      className="w-full h-9.5 text-xs rounded-xl border border-border/70 bg-card px-3"
                    >
                      {Object.entries(priorityLabels).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-foreground block">
                    شرح و ضرورت برگزاری جلسه
                  </label>
                  <Textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="text-xs rounded-xl"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Time & Place Card */}
            <Card className="border border-border/70 shadow-xs">
              <CardHeader className="p-4 sm:p-5 border-b border-border/60">
                <h3 className="text-xs sm:text-sm font-bold text-foreground">
                  زمان و مکان پیشنهادی جلسه
                </h3>
              </CardHeader>

              <CardContent className="p-4 sm:p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="font-bold text-foreground block">تاریخ پیشنهادی</label>
                    <MultiCalendarDatePicker
                      value={form.preferred_date}
                      onChange={(iso) => setForm({ ...form, preferred_date: iso })}
                      className="h-9.5 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-foreground block">ساعت پیشنهادی آغاز</label>
                    <TimePicker
                      value={form.preferred_start_time}
                      onChange={(time) => setForm({ ...form, preferred_start_time: time })}
                      className="h-9.5 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-foreground block">مدت تخمینی (دقیقه)</label>
                    <Input
                      type="number"
                      min={15}
                      step={15}
                      value={form.estimated_duration_minutes}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          estimated_duration_minutes: hasDestinations && e.target.value === ''
                            ? ''
                            : Number(e.target.value),
                        })
                      }
                      className="h-9.5 text-xs rounded-xl font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-foreground block">محل پیشنهادی برگزاری</label>
                  <ProposedLocationField
                    value={form.proposed_location}
                    venues={venues}
                    onChange={(value) => setForm({ ...form, proposed_location: value })}
                  />
                </div>
              </CardContent>
            </Card>

            <ProposedParticipantsCard
              hasRequester={Boolean(requesterUnitId)}
              employees={selectableEmployees}
              selectedIds={form.participant_ids}
              onChange={ids => setForm(previous => ({ ...previous, participant_ids: ids }))}
              disabled={busy}
            />
          </section>

          {/* Sidebar Column */}
          <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <RequestActionsPanel>
              {returned && <RequestReturnNotice {...returned} />}
              {returned && request.status === 'RETURNED_BY_TARGET' && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  اگر موضوع یا هدف جلسه را تغییر دهید، با ذخیرهٔ اصلاحات درخواست برای تأیید مجدد به رئیس ریاست درخواست‌کننده می‌رود.
                </p>
              )}
              <Button
                disabled={busy || !form.subject.trim() || (isMultiDirectorate && targetIds.length < 2)}
                onClick={() => handleSave()}
                className="w-full h-9.5 text-xs font-semibold rounded-xl gap-2 bg-primary hover:bg-primary/90 text-white shadow-xs"
              >
                <Save className="size-3.5" />
                <span>{busy ? 'در حال ذخیره…' : saveLabel}</span>
              </Button>

              {showSendAction && (
                <Button
                  variant="outline"
                  disabled={busy || !form.subject.trim()}
                  onClick={() => handleSave(true)}
                  className="w-full h-9.5 text-xs font-semibold rounded-xl text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20"
                >
                  <span>{returned ? `ذخیره و ارسال مجدد به ${returned.destination}` : 'ذخیره و ارسال برای بررسی'}</span>
                </Button>
              )}

              <Button
                variant="ghost"
                onClick={() => navigate(`/meeting-requests/${id}`)}
                className="w-full h-9 text-xs font-semibold rounded-xl text-muted-foreground hover:text-foreground"
              >
                انصراف و بازگشت
              </Button>
            </RequestActionsPanel>
          </aside>
        </div>
      )}
    </div>
  )
}
