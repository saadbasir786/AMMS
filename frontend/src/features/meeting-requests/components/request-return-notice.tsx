import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

export function RequestReturnNotice({ source, reason }: { source: string; reason?: string | null }) {
  return (
    <Alert className="rounded-xl border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/20">
      <AlertTitle>برگشت جهت اصلاح از سوی {source}</AlertTitle>
      <AlertDescription className="whitespace-pre-wrap break-words">
        {reason || 'دلیل برگشت ثبت نشده است.'}
      </AlertDescription>
    </Alert>
  )
}
