import { ChevronDown, FilePlus2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { createRequestOptions } from '../lib/create-request-options'

export function CreateRequestDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="gap-1.5 text-xs text-white !text-white">
          <FilePlus2 className="size-3.5 text-white" />
          <span>ثبت درخواست جدید</span>
          <ChevronDown className="size-3.5 text-white/80" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        {createRequestOptions.map((opt) => {
          const Icon = opt.icon
          return (
            <DropdownMenuItem key={opt.to} asChild className="p-2 cursor-pointer rounded-lg">
              <a href={opt.to} className="flex items-start gap-2.5 w-full">
                <div className="size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="size-3.5" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <strong className="text-xs font-bold text-foreground block truncate">
                    {opt.label}
                  </strong>
                  <span className="text-[10px] text-muted-foreground block truncate">
                    {opt.description}
                  </span>
                </div>
              </a>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
