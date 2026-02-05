import * as React from "react"

import { cn } from "@/lib/utils"

type PageHeaderSize = "lg" | "md" | "sm"

const titleSizes: Record<PageHeaderSize, string> = {
  lg: "text-3xl font-bold tracking-tight",
  md: "text-2xl font-semibold tracking-tight",
  sm: "text-xl font-semibold tracking-tight",
}

const descriptionSizes: Record<PageHeaderSize, string> = {
  lg: "text-muted-foreground",
  md: "text-sm text-muted-foreground",
  sm: "text-sm text-muted-foreground",
}

export function PageHeader({
  title,
  description,
  actions,
  size = "lg",
  className,
  titleClassName,
  descriptionClassName,
  actionsClassName,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  size?: PageHeaderSize
  className?: string
  titleClassName?: string
  descriptionClassName?: string
  actionsClassName?: string
}) {
  const hasActions = Boolean(actions)

  return (
    <div
      className={cn(
        hasActions
          ? "flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          : "space-y-2",
        className
      )}
    >
      <div className={cn(hasActions ? "space-y-1" : "space-y-2")}>
        <h1 className={cn(titleSizes[size], titleClassName)}>{title}</h1>
        {description ? (
          <p className={cn(descriptionSizes[size], descriptionClassName)}>
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className={cn("flex items-center gap-2", actionsClassName)}>
          {actions}
        </div>
      ) : null}
    </div>
  )
}
