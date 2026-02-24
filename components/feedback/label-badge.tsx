"use client"

import { Badge } from "@/components/ui/badge"

type LabelBadgeProps = {
  name: string
  color: string
}

export function LabelBadge({ name, color }: LabelBadgeProps) {
  return (
    <Badge
      variant="outline"
      className="gap-1.5 px-2 py-0.5 text-xs"
      style={{
        borderColor: `${color}40`,
        backgroundColor: `${color}15`,
        color: color,
      }}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      {name}
    </Badge>
  )
}
