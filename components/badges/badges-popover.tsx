"use client"

import * as React from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { ArrowUpRight, Medal, Sparkle, Trophy } from "@phosphor-icons/react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { overlayPanelClassName } from "@/components/ui/overlay-panel"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { TiltCard } from "@/components/ui/tilt-card"
import { BADGE_ICONS, getBadgeTone } from "@/lib/gamification/badge-visuals"
import { useFetchOnOpen } from "@/lib/use-fetch-on-open"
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
  rank: number | null
  totalPoints: number | null
  pointsToNextRank: number | null
  isAdmin: boolean
}

type RankTone = {
  container: string
  iconBg: string
  chip: string
}

const RANK_TONES: RankTone[] = [
  {
    container:
      "border-amber-500/40 bg-gradient-to-br from-amber-500/20 via-rose-500/10 to-transparent",
    iconBg:
      "bg-gradient-to-br from-amber-500/30 to-rose-500/20 text-amber-800 dark:text-amber-100",
    chip: "bg-gradient-to-r from-amber-500/30 to-rose-500/20 text-amber-900 dark:text-amber-100",
  },
  {
    container:
      "border-slate-400/40 bg-gradient-to-br from-slate-400/20 via-sky-400/10 to-transparent",
    iconBg:
      "bg-gradient-to-br from-slate-400/30 to-sky-400/20 text-slate-800 dark:text-slate-100",
    chip: "bg-gradient-to-r from-slate-400/30 to-sky-400/20 text-slate-900 dark:text-slate-100",
  },
  {
    container:
      "border-orange-400/40 bg-gradient-to-br from-orange-400/20 via-pink-400/10 to-transparent",
    iconBg:
      "bg-gradient-to-br from-orange-400/30 to-pink-400/20 text-orange-800 dark:text-orange-100",
    chip: "bg-gradient-to-r from-orange-400/30 to-pink-400/20 text-orange-900 dark:text-orange-100",
  },
]

const DEFAULT_RANK_TONE: RankTone = {
  container: "border-border/60 bg-muted/30",
  iconBg: "bg-muted/60 text-muted-foreground",
  chip: "bg-muted text-muted-foreground",
}

const LEADERBOARD_ADMIN_STORAGE_KEY = "pulse:leaderboard:include-admins"

export function BadgesPopover() {
  const [open, setOpen] = React.useState(false)
  const [status, setStatus] = React.useState<"idle" | "loading" | "error">("idle")
  const [badges, setBadges] = React.useState<BadgeProgress[]>([])
  const [earnedCount, setEarnedCount] = React.useState(0)
  const [totalCount, setTotalCount] = React.useState(0)
  const [rank, setRank] = React.useState<number | null>(null)
  const [totalPoints, setTotalPoints] = React.useState<number | null>(null)
  const [pointsToNextRank, setPointsToNextRank] = React.useState<number | null>(
    null
  )
  const [isAdmin, setIsAdmin] = React.useState(false)
  const [includeAdmins, setIncludeAdmins] = React.useState(false)

  const numberFormatter = React.useMemo(
    () => new Intl.NumberFormat("en-US"),
    []
  )

  const refresh = React.useCallback(async () => {
    setStatus("loading")
    try {
      const storedPreference =
        typeof window !== "undefined" &&
        localStorage.getItem(LEADERBOARD_ADMIN_STORAGE_KEY) === "true"
      setIncludeAdmins(Boolean(storedPreference))
      const url = storedPreference ? "/api/badges?includeAdmins=1" : "/api/badges"
      const response = await fetch(url, { cache: "no-store" })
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
      setRank(typeof data.rank === "number" ? data.rank : null)
      setTotalPoints(
        typeof data.totalPoints === "number" ? data.totalPoints : null
      )
      setPointsToNextRank(
        typeof data.pointsToNextRank === "number" ? data.pointsToNextRank : null
      )
      setIsAdmin(Boolean(data.isAdmin))
      setStatus("idle")
    } catch {
      setStatus("error")
    }
  }, [])

  useFetchOnOpen(open, refresh)

  const rankTone =
    typeof rank === "number" && rank <= RANK_TONES.length
      ? RANK_TONES[rank - 1]
      : DEFAULT_RANK_TONE
  const RankIcon = rank === 1 ? Trophy : rank && rank <= 3 ? Medal : Sparkle
  const formattedPoints =
    typeof totalPoints === "number"
      ? numberFormatter.format(totalPoints)
      : "0"
  const formattedPointsToNext =
    typeof pointsToNextRank === "number"
      ? numberFormatter.format(pointsToNextRank)
      : null
  const nextRank = typeof rank === "number" && rank > 1 ? rank - 1 : null
  const targetPoints =
    typeof totalPoints === "number" && typeof pointsToNextRank === "number"
      ? totalPoints + pointsToNextRank
      : null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton aria-label="Your badges">
          <span className="sr-only">Your badges</span>
          <Medal className="h-4 w-4" weight="duotone" />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={12}
        className={cn(overlayPanelClassName, "w-[320px] sm:w-[360px]")}
      >
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="will-change-transform"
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
          <div className="px-4 pb-2 pt-3">
            {status === "loading" ? (
              <RankSkeleton />
            ) : status === "error" ? (
              <div className="rounded-xl border border-dashed border-border/60 px-3 py-3 text-center text-[11px] text-muted-foreground">
                Rank info unavailable.
              </div>
            ) : isAdmin && !includeAdmins ? (
              <div className="rounded-xl border border-dashed border-border/60 px-3 py-3 text-center text-[11px] text-muted-foreground">
                Admins are excluded from leaderboard rankings.
              </div>
            ) : typeof rank !== "number" ? (
              <div className="rounded-xl border border-dashed border-border/60 px-3 py-3 text-center text-[11px] text-muted-foreground">
                Start contributing to earn a leaderboard rank.
              </div>
            ) : (
              <div
                className={cn(
                  "rounded-2xl border p-3 shadow-sm",
                  rankTone.container,
                  rank === 1 && "animate-pulse-glow"
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full border ring-1 ring-white/10",
                        rankTone.iconBg
                      )}
                    >
                      <RankIcon className="h-4 w-4" weight="duotone" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                        Leaderboard rank
                      </div>
                      <div className="text-lg font-semibold">#{rank}</div>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "border-0 px-2 py-1 text-[10px] uppercase tracking-[0.2em] shadow-sm",
                      rankTone.chip
                    )}
                  >
                    {formattedPoints} pts
                  </Badge>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <ArrowUpRight className="h-3 w-3" weight="duotone" />
                    {rank === 1 ||
                    formattedPointsToNext === null ||
                    nextRank === null
                      ? "You're leading the leaderboard."
                      : `${formattedPointsToNext} pts to pass #${nextRank}`}
                  </span>
                  {typeof targetPoints === "number" ? (
                    <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      Goal {numberFormatter.format(targetPoints)} pts
                    </span>
                  ) : null}
                </div>
              </div>
            )}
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
        </motion.div>
      </PopoverContent>
    </Popover>
  )
}

const BadgeTile = React.memo(function BadgeTile({ badge }: { badge: BadgeProgress }) {
  const Icon = BADGE_ICONS[badge.key]
  const tone = getBadgeTone(badge.key)
  const currentValue = Math.max(0, badge.currentValue ?? 0)
  const threshold = badge.threshold > 0 ? badge.threshold : 1
  const computedProgress = badge.threshold > 0 ? currentValue / badge.threshold : 1
  const progress = Number.isFinite(badge.progress)
    ? Math.max(0, Math.min(badge.progress, 1))
    : Math.max(0, Math.min(computedProgress, 1))

  return (
    <TiltCard
      tilt={8}
      scale={1.03}
      hoverLift={-3}
      className="w-full"
      title={`${badge.title} - ${badge.description}${badge.earned ? "" : " (locked)"}`}
    >
      <div
        className={cn(
          "group relative flex h-24 items-center justify-center overflow-hidden rounded-xl border p-2 transition-shadow",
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
            weight="duotone"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 flex translate-y-1 flex-col justify-center gap-2.5 rounded-xl bg-background/90 px-3 py-3 opacity-0 backdrop-blur-none transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-hover:backdrop-blur-sm">
          <div>
            <div className="text-xs font-semibold leading-snug text-foreground">
              {badge.title}
            </div>
            <div className="mt-0.5 text-[10px] leading-tight text-muted-foreground/80">
              {badge.earned ? "Earned" : "In progress"}
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/70">
              <motion.div
                initial={false}
                animate={{ scaleX: progress }}
                style={{ transformOrigin: "left" }}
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
        </div>
        <span className="sr-only">{badge.description}</span>
      </div>
    </TiltCard>
  )
});

function BadgesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {Array.from({ length: 9 }).map((_, index) => (
        <div
          key={index}
          className="flex h-24 items-center justify-center rounded-xl border border-border/60 bg-card/60 p-2"
        >
          <Skeleton className="h-10 w-10 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function RankSkeleton() {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-24 rounded-full" />
            <Skeleton className="h-4 w-14 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <div className="mt-3 flex items-center justify-between">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="h-3 w-20 rounded-full" />
      </div>
    </div>
  )
}
