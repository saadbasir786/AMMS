import type { ComponentProps } from 'react'
import { Building2, Users2 } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ParticipantPicker } from '@/shared/components'

type ProposedParticipantsCardProps = Pick<
  ComponentProps<typeof ParticipantPicker>,
  'employees' | 'selectedIds' | 'onChange' | 'disabled'
> & { hasRequester: boolean }

export function ProposedParticipantsCard({ hasRequester, ...pickerProps }: ProposedParticipantsCardProps) {
  return (
    <Card className="rounded-2xl border border-border/70 shadow-xs">
      <CardHeader className="p-3.5 sm:p-4 border-b border-border/60">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Users2 className="size-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-foreground">اشتراک‌کنندگان پیشنهادی</h3>
            <p className="text-[11px] text-muted-foreground">می‌توانید یک یا چند کارمند را انتخاب کنید.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3.5 sm:p-4">
        {hasRequester ? (
          <ParticipantPicker
            {...pickerProps}
            placeholder="انتخاب اشتراک‌کنندگان پیشنهادی..."
            searchPlaceholder="جستجو با نام کارمند، ریاست یا شمارهٔ کارمندی..."
            emptyMessage="کارمندی با این مشخصات یافت نشد."
          />
        ) : (
          <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl space-y-1">
            <Building2 className="size-5 mx-auto text-muted-foreground/60" />
            <p>برای انتخاب اشتراک‌کنندگان، ابتدا ریاست درخواست‌کننده را مشخص نمایید.</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
