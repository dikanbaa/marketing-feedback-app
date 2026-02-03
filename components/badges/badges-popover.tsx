"use client"

import * as React from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { Medal } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { BADGE_ICONS, getBadgeTone } from "@/lib/gamification/badge-visuals"
import { cn } from "@/lib/utils"
import type { BadgeKey } from "@prisma/client"

type BadgeProgress = {
  key: BadgeKey
  title: string
  description: string
  threshold: number
  currentValue: number
  earned: boolean
  progress: number
}

type BadgeResponse = {
  badges: BadgeProgress[]
  earnedCount: number
  totalCount: number
}

export function BadgesPopover() {
  const [open, setOpen] = React.useState(false)
  const [status, setStatus] = React.useState<"idle" | "loading" | "error">("idle")
  const [badges, setBadges] = React.useState<BadgeProgress[]>([])
  const [earnedCount, setEarnedCount] = React.useState(0)
  const [totalCount, setTotalCount] = React.useState(0)

  const refresh = React.useCallback(async () => {
    setStatus("loading")
    try {
      const response = await fetch("/api/badges", { cache: "no-store" })
      if (!response.ok) throw new Error("Request failed")
      const data = (await response.json()) as BadgeResponse
      const nextBadges = Array.isArray(data.badges) ? data.badges : []
      setBadges(nextBadges)
      setEarnedCount(
        typeof data.earnedCount === "number"
          ? data.earnedCount
          : nextBadges.filter((badge) => badge.earned).length
      )
      setTotalCount(
        typeof data.totalCount === "number" ? data.totalCount : nextBadges.length
      )
      setStatus("idle")
    } catch {
      setStatus("error")
    }
  }, [])

  React.useEffect(() => {
    if (!open) return
    refresh()
  }, [open, refresh])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative">
          <span className="sr-only">Your badges</span>
          <Medal className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={12}
        className="w-[320px] rounded-2xl border-border/70 bg-popover/95 p-0 shadow-2xl backdrop-blur sm:w-[360px]"
      >
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <div className="text-sm font-semibold">Your badges</div>
          {status === "loading" ? (
            <Skeleton className="h-5 w-12 rounded-full" />
          ) : totalCount > 0 ? (
            <Badge
              variant="outline"
              className="border-white/10 bg-muted/40 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"
            >
              {earnedCount}/{totalCount}
            </Badge>
          ) : null}
        </div>
        <div className="px-4 py-4">
          {status === "loading" ? (
            <BadgesSkeleton />
          ) : status === "error" ? (
            <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted-foreground">
              <div>Unable to load badges.</div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={refresh}
              >
                Try again
              </Button>
            </div>
          ) : badges.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted-foreground">
              Badges will appear once you start contributing.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {badges.map((badge) => (
                <BadgeTile key={badge.key} badge={badge} />
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border/70 px-4 py-3">
          <span className="text-[11px] text-muted-foreground">
            Keep contributing to unlock more.
          </span>
          <Button asChild size="sm" variant="secondary">
            <Link href="/leaderboard#your-badges">View all</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function BadgeTile({ badge }: { badge: BadgeProgress }) {
  const Icon = BADGE_ICONS[badge.key]
  const tone = getBadgeTone(badge.key)
  const currentValue = Math.max(0, badge.currentValue ?? 0)
  const threshold = badge.threshold > 0 ? badge.threshold : 1
  const computedProgress = badge.threshold > 0 ? currentValue / badge.threshold : 1
  const progress = Number.isFinite(badge.progress)
    ? Math.max(0, Math.min(badge.progress, 1))
    : Math.max(0, Math.min(computedProgress, 1))

  return (
    <motion.div
      whileHover={{ y: -2, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 280, damping: 22 }}
      title={`${badge.title} - ${badge.description}${badge.earned ? "" : " (locked)"}`}
      className={cn(
        "group relative flex h-20 items-center justify-center overflow-hidden rounded-xl border p-2 transition-shadow",
        badge.earned
          ? cn(tone.container, "shadow-sm hover:shadow-md")
          : "border-dashed bg-muted/20 text-muted-foreground/70"
      )}
    >
      <div
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-full border ring-1 ring-white/10 transition-transform duration-200 group-hover:scale-105",
          badge.earned ? tone.iconBg : "bg-muted/60 text-muted-foreground"
        )}
      >
        <Icon
          className={cn(
            "h-4 w-4",
            badge.earned ? tone.icon : "text-muted-foreground"
          )}
        />
      </div>
      <div className="pointer-events-none absolute inset-0 flex translate-y-1 flex-col justify-end gap-1 rounded-xl bg-background/90 px-2 pb-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-hover:backdrop-blur-sm">
        <div className="text-[11px] font-semibold text-foreground">
          {badge.title}
        </div>
        <div className="flex items-center gap-2 text-[9px] text-muted-foreground">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted/70">
            <motion.div
              initial={false}
              animate={{ width: `${progress * 100}%` }}
              transition={{ duration: 0.35 }}
              className={cn(
                "h-full rounded-full",
                badge.earned ? tone.progress : "bg-muted-foreground/40"
              )}
            />
          </div>
          <span className="tabular-nums">
            {Math.min(currentValue, threshold)}/{threshold}
          </span>
        </div>
        <div className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          {badge.earned ? "Earned" : "In progress"}
        </div>
      </div>
      <span className="sr-only">{badge.description}</span>
    </motion.div>
  )
}

function BadgesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {Array.from({ length: 9 }).map((_, index) => (
        <div
          key={index}
          className="flex h-20 items-center justify-center rounded-xl border border-border/60 bg-card/60 p-2"
        >
          <Skeleton className="h-10 w-10 rounded-full" />
        </div>
      ))}
    </div>
  )
}
