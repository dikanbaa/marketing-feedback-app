import * as React from "react"
import Link from "next/link"
import { ArrowLeft, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export function BackLink({
  href,
  children,
  className,
  iconClassName,
  showIcon = true,
  Icon = ArrowLeft,
}: {
  href: string
  children: React.ReactNode
  className?: string
  iconClassName?: string
  showIcon?: boolean
  Icon?: LucideIcon
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
        className
      )}
    >
      {showIcon ? <Icon className={cn("h-4 w-4", iconClassName)} /> : null}
      {children}
    </Link>
  )
}
