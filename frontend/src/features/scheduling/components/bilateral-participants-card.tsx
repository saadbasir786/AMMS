import { useState } from 'react'
import { ConfirmDialog } from '@/components/amms/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SearchableSelect } from '@/components/ui/searchable-select'
import type { BilateralSchedulingCapabilities, BilateralSide } from '@/features/meeting-requests/lib/request-capabilities'
import type { EmployeeItem } from '@/shared/types'

type RosterRequest = {
  units: { role: BilateralSide; organizational_unit_id: number; unit: { name: string } }[]
  nominations: { participant_stage: string; nominated_by_unit_id: number; employee_id: number; employee: EmployeeItem }[]
  participants: { participant_type: string; employee: EmployeeItem }[]
  requester_participants_confirmed_at?: string | null
  target_participants_confirmed_at?: string | null
}

type RosterProps = {
  request: RosterRequest
  side: BilateralSide
  employees: EmployeeItem[]
  permissions?: BilateralSchedulingCapabilities['sides'][BilateralSide]
  busy: boolean
  onAction: (endpoint: string, data?: Record<string, number>) => Promise<boolean>
}

export function BilateralParticipantsCard({ request, side, employees, permissions, busy, onAction }: RosterProps) {
  const [selection, setSelection] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const unit = request.units.find((unit) => unit.role === side)
  if (!unit) return null
  const unitId = Number(unit.organizational_unit_id)
  const requester = side === 'REQUESTER'
  const confirmed = requester ? request.requester_participants_confirmed_at : request.target_participants_confirmed_at
  const final = request.nominations.filter((person) => person.participant_stage === 'FINAL')
  const people = final.filter((person) => Number(person.nominated_by_unit_id) === unitId)
  const nominated = new Set(final.map((person) => Number(person.employee_id)))
  const proposed = new Set(request.participants.filter((p) => p.participant_type === 'PROPOSED').map((p) => p.employee.id))
  const options = permissions?.nominate ? employees.filter((employee) =>
    employee.status === 'ACTIVE' && employee.unit_scope_ids?.includes(unitId) && !nominated.has(employee.id)
  ).map((employee) => ({
    value: employee.id, label: employee.full_name, description: employee.unit?.name,
    badge: proposed.has(employee.id) ? 'پیشنهادی' : undefined,
  })).sort((a, b) => Number(!!b.badge) - Number(!!a.badge)) : []
  const title = requester ? 'ریاست درخواست‌کننده' : 'ریاست مقصد'

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">اشتراک‌کنندگان {title}</CardTitle>
          <Badge variant={confirmed ? 'default' : 'outline'}>{confirmed ? 'تأیید شده' : 'در انتظار تأیید'}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">{unit.unit.name}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {people.length ? <ul className="space-y-1 text-sm">
          {people.map((person) => <li key={person.employee_id}>{person.employee.full_name}</li>)}
        </ul> : <p className="text-xs text-muted-foreground">هنوز کسی از این ریاست معرفی نشده است.</p>}
        {!confirmed && permissions?.nominate && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-40 flex-1">
              <SearchableSelect options={options} value={selection} onChange={(id) => setSelection(Number(id) || null)}
                disabled={busy} placeholder="انتخاب کارمند ریاست" searchPlaceholder="جستجو بر اساس نام یا واحد"
                emptyMessage="کارمندی برای معرفی یافت نشد." />
            </div>
            <Button variant="outline" disabled={busy || !selection} onClick={async () => {
              if (selection && await onAction('participant-nominations', { nominated_by_unit_id: unitId, employee_id: selection })) setSelection(null)
            }}>معرفی اشتراک‌کننده</Button>
          </div>
        )}
        {!confirmed && permissions?.confirm && people.length > 0 && <>
          <Button disabled={busy} onClick={() => setConfirming(true)}>تأیید فهرست {title}</Button>
          <ConfirmDialog open={confirming} onOpenChange={setConfirming}
            title={`فهرست اشتراک‌کنندگان ${unit.unit.name} تأیید شود؟`}
            description="پس از تأیید، فهرست این ریاست برای زمان‌بندی جلسه قفل می‌شود."
            confirmLabel="تأیید فهرست"
            onConfirm={() => onAction(requester ? 'requester-participants/confirm' : 'target-participants/confirm')} />
        </>}
      </CardContent>
    </Card>
  )
}
