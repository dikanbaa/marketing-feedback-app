import * as React from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export function PageHeaderSkeleton({
  withIcon = false,
  titleClassName = "h-9 w-48",
  descriptionClassName = "h-4 w-72",
  className,
  actions,
}: {
  withIcon?: boolean
  titleClassName?: string
  descriptionClassName?: string
  className?: string
  actions?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        actions
          ? "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          : "space-y-2",
        className
      )}
    >
      <div className="space-y-2">
        <div className={cn(withIcon && "flex items-center gap-3")}>
          {withIcon ? <Skeleton className="h-10 w-10 rounded-lg" /> : null}
          <Skeleton className={titleClassName} />
        </div>
        <Skeleton className={descriptionClassName} />
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}
