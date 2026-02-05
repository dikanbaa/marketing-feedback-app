import * as React from "react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

type EmptyStateSize = "md" | "lg"

const paddingSizes: Record<EmptyStateSize, string> = {
  md: "p-8",
  lg: "p-12",
}

const iconWrapperSizes: Record<EmptyStateSize, string> = {
  md: "h-10 w-10",
  lg: "h-12 w-12",
}

const iconSizes: Record<EmptyStateSize, string> = {
  md: "h-5 w-5",
  lg: "h-6 w-6",
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  actions,
  children,
  size = "lg",
  className,
  contentClassName,
  iconWrapperClassName,
  iconClassName,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: LucideIcon
  actions?: React.ReactNode
  children?: React.ReactNode
  size?: EmptyStateSize
  className?: string
  contentClassName?: string
  iconWrapperClassName?: string
  iconClassName?: string
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card text-center",
        paddingSizes[size],
        className
      )}
    >
      <div className={cn("mx-auto max-w-sm space-y-3", contentClassName)}>
        {Icon ? (
          <div
            className={cn(
              "mx-auto flex items-center justify-center rounded-full bg-primary/10",
              iconWrapperSizes[size],
              iconWrapperClassName
            )}
          >
            <Icon className={cn("text-primary", iconSizes[size], iconClassName)} />
          </div>
        ) : null}
        {title ? <p className="text-base font-semibold">{title}</p> : null}
        {description ? (
          <p className="text-muted-foreground">{description}</p>
        ) : null}
        {children}
        {actions ? (
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  )
}
