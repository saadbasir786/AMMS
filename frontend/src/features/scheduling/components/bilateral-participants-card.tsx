import { useState } from 'react'
import { CheckCircle2, Save, Users2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/amms/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ParticipantPicker } from '@/shared/components'
import type { BilateralSchedulingCapabilities, BilateralSide } from '@/features/meeting-requests/lib/request-capabilities'
import type { EmployeeItem } from '@/shared/types'

type RosterRequest = {
  units: { role: BilateralSide; organizational_unit_id: number; unit: { name: string } }[]
  nominations: { participant_stage: string; nominated_by_unit_id: number; employee_id: number; employee: EmployeeItem }[]
  participants: { participant_type: string; employee: EmployeeItem }[]
  actions?: { action: string; metadata?: { unit_id?: number } | null }[]
  requester_participants_confirmed_at?: string | null
  target_participants_confirmed_at?: string | null
}

type RosterProps = {
  request: RosterRequest
  side: BilateralSide
  employees: EmployeeItem[]
  permissions?: BilateralSchedulingCapabilities['sides'][BilateralSide]
  busy: boolean
  onAction: (endpoint: string, data: Record<string, number | number[]>) => Promise<boolean>
}

export function BilateralParticipantsCard({ request, side, employees, permissions, busy, onAction }: RosterProps) {
  const [draft, setDraft] = useState<number[] | null>(null)
  const [confirming, setConfirming] = useState(false)
  const unit = request.units.find((unit) => unit.role === side)
  if (!unit) return null
  const unitId = Number(unit.organizational_unit_id)
  const requester = side === 'REQUESTER'
  const confirmed = requester ? request.requester_participants_confirmed_at : request.target_participants_confirmed_at
  const final = request.nominations.filter((person) => person.participant_stage === 'FINAL')
  const people = final.filter((person) => Number(person.nominated_by_unit_id) === unitId)
  const savedIds = people.map(person => Number(person.employee_id))
  const editable = !confirmed && permissions?.nominate
  const otherIds = new Set(final.filter(person => Number(person.nominated_by_unit_id) !== unitId)
    .map(person => Number(person.employee_id)))
  const proposed = new Set(request.participants.filter(p => p.participant_type === 'PROPOSED').map(p => p.employee.id))
  const eligible = editable ? employees.filter(employee =>
    employee.status === 'ACTIVE' && employee.unit_scope_ids?.includes(unitId) && !otherIds.has(employee.id)
  ).sort((a, b) => Number(proposed.has(b.id)) - Number(proposed.has(a.id))) : []
  // An explicitly cleared roster must not reselect the original proposals on reload.
  const hasSaved = savedIds.length > 0 || request.actions?.some(event =>
    event.action === 'PARTICIPANT_LIST_SAVED' && Number(event.metadata?.unit_id) === unitId)
  const suggestedIds = eligible.filter(employee => proposed.has(employee.id)).map(employee => employee.id)
  const selectedIds = draft ?? (hasSaved ? savedIds : suggestedIds)
  const selected = new Set(selectedIds)
  const dirty = selected.size !== savedIds.length || savedIds.some(id => !selected.has(id))
    || (!hasSaved && suggestedIds.length > 0 && draft !== null)
  const eligibleIds = new Set(eligible.map(employee => employee.id))
  const unavailable = editable ? people.filter(person =>
    selected.has(Number(person.employee_id)) && !eligibleIds.has(Number(person.employee_id))) : []
  const title = requester ? 'ریاست درخواست‌کننده' : 'ریاست مقصد'

  const save = async () => {
    const saved = await onAction('participant-nominations', {
      nominated_by_unit_id: unitId, employee_ids: selectedIds, expected_employee_ids: savedIds,
    })
    if (saved) setDraft(null)
  }

  return (
    <Card className="rounded-2xl border border-border/70 shadow-xs" dir="rtl">
      <CardHeader className="border-b border-border/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">اشتراک‌کنندگان {title}</CardTitle>
          <Badge variant={confirmed ? 'default' : 'outline'}>
            {confirmed ? 'تأیید شده' : editable && dirty ? 'ذخیره نشده' : hasSaved ? 'ذخیره شده' : 'در انتظار معرفی'}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{unit.unit.name}</p>
      </CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-5">
        {editable ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <Users2 className="size-4 text-primary" />اشتراک‌کنندگان نهایی جلسه
              </span>
              <span className="text-[11px] text-muted-foreground">{selectedIds.length} نفر انتخاب شده</span>
            </div>
            <ParticipantPicker
              employees={eligible}
              selectedIds={selectedIds}
              onChange={setDraft}
              disabled={busy}
              placeholder="جستجو و انتخاب اشتراک‌کنندگان نهایی..."
              emptyMessage="کارمندی برای معرفی یافت نشد."
            />
            {unavailable.map(person => (
              <div key={person.employee_id} className="flex items-center justify-between gap-2 text-xs text-destructive">
                <span>{person.employee.full_name} دیگر در فهرست کارمندان مجاز نیست.</span>
                <Button variant="outline" size="sm" disabled={busy}
                  onClick={() => setDraft(selectedIds.filter(id => id !== Number(person.employee_id)))}>حذف</Button>
              </div>
            ))}
            <p className="text-xs leading-5 text-muted-foreground" role="status">
              {!hasSaved && draft === null && suggestedIds.length > 0
                ? 'کارمندان پیشنهادی این ریاست از قبل انتخاب شده‌اند. فهرست را بازبینی و ذخیره کنید.'
                : dirty ? 'پیش از تأیید، تغییرات فهرست را ذخیره کنید.'
                : !savedIds.length ? 'برای تأیید فهرست، حداقل یک نفر را انتخاب و ذخیره کنید.'
                : 'فهرست ذخیره شده است و تا پیش از تأیید قابل اصلاح است.'}
            </p>
          </div>
        ) : people.length ? (
          <ul className="space-y-1 text-sm">
            {people.map(person => <li key={person.employee_id}>{person.employee.full_name}</li>)}
          </ul>
        ) : <p className="text-xs text-muted-foreground">هنوز کسی از این ریاست معرفی نشده است.</p>}
        {!confirmed && (editable || permissions?.confirm) && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-border/50 pt-3">
            {editable && (
              <Button type="button" className="rounded-xl" onClick={save}
                disabled={busy || !dirty || unavailable.length > 0}>
                <Save className="size-4" />ذخیرهٔ فهرست
              </Button>
            )}
            {permissions?.confirm && people.length > 0 && (
              <Button type="button" className="rounded-xl bg-none bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={busy || dirty || unavailable.length > 0} onClick={() => setConfirming(true)}>
                <CheckCircle2 className="size-4" />تأیید فهرست {title}
              </Button>
            )}
          </div>
        )}
        {!confirmed && permissions?.confirm && !dirty && people.length > 0 && (
          <ConfirmDialog open={confirming} onOpenChange={setConfirming}
            title={`فهرست اشتراک‌کنندگان ${unit.unit.name} تأیید شود؟`}
            description="پس از تأیید، فهرست این ریاست برای زمان‌بندی جلسه قفل می‌شود."
            confirmLabel="تأیید فهرست"
            onConfirm={async () => {
              await onAction(requester ? 'requester-participants/confirm' : 'target-participants/confirm',
                { expected_employee_ids: savedIds })
            }}>
            <ul className="max-h-48 overflow-auto text-sm">
              {people.map(person => <li key={person.employee_id}>{person.employee.full_name}</li>)}
            </ul>
          </ConfirmDialog>
        )}
      </CardContent>
    </Card>
  )
}
