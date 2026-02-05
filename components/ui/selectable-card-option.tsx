import * as React from "react"
import { motion, type MotionProps } from "motion/react"

import { cn } from "@/lib/utils"

export function SelectableCardOption({
  isSelected,
  onSelect,
  className,
  selectedClassName,
  unselectedClassName,
  indicatorId,
  indicatorClassName,
  indicatorTransition,
  children,
  type = "button",
  ...props
}: {
  isSelected: boolean
  onSelect: () => void
  className?: string
  selectedClassName?: string
  unselectedClassName?: string
  indicatorId?: string
  indicatorClassName?: string
  indicatorTransition?: MotionProps["transition"]
  children: React.ReactNode
} & Omit<React.ComponentProps<typeof motion.button>, "onClick">) {
  return (
    <motion.button
      type={type}
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        "relative overflow-hidden rounded-xl border text-left transition-all duration-200",
        isSelected ? selectedClassName : unselectedClassName,
        className
      )}
      {...props}
    >
      {children}
      {isSelected && indicatorId ? (
        <motion.span
          layoutId={indicatorId}
          className={cn(
            "pointer-events-none absolute inset-0 rounded-lg border-2 border-primary",
            indicatorClassName
          )}
          transition={indicatorTransition}
        />
      ) : null}
    </motion.button>
  )
}
