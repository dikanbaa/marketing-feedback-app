import * as React from "react"

import { cn } from "@/lib/utils"

export function CharacterCountField({
  label,
  count,
  max,
  className,
  labelClassName,
  countClassName,
  children,
}: {
  label: string
  count: number
  max: number
  className?: string
  labelClassName?: string
  countClassName?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label className={cn("text-sm font-medium", labelClassName)}>
          {label}
        </label>
        <span className={cn("text-xs text-muted-foreground", countClassName)}>
          {count}/{max}
        </span>
      </div>
      {children}
    </div>
  )
}
