import { Building2 } from 'lucide-react'
import { MultiSearchableSelect } from '@/components/ui/multi-searchable-select'
import { isFormalGovernanceUnit } from '@/features/organization'
import type { OrganizationalUnit } from '../types'

type TargetDirectoratesFieldProps = {
  units: OrganizationalUnit[]
  requesterId: number
  value: number[]
  onChange: (ids: number[]) => void
}

export function TargetDirectoratesField({ units, requesterId, value, onChange }: TargetDirectoratesFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-foreground block">
        واحدهای اداری مقصد مشارکت‌کننده <span className="text-destructive">*</span>
      </label>
      <MultiSearchableSelect
        options={units
          .filter(unit => isFormalGovernanceUnit(unit) && Number(unit.id) !== requesterId)
          .map(unit => ({ value: unit.id, label: unit.name, badge: unit.code, icon: Building2 }))}
        value={value}
        onChange={onChange}
        placeholder="انتخاب یا جستجوی واحدهای اداری مقصد..."
        searchPlaceholder="جستجوی نام یا کد واحد اداری مقصد..."
        emptyMessage="واحد اداری مقصدی با این مشخصات یافت نشد."
      />
      <p className="text-[11px] text-muted-foreground">حداقل دو ریاست مقصد را انتخاب کنید.</p>
    </div>
  )
}
