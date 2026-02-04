import type { BadgeKey } from "@prisma/client"
import type { Icon } from "@phosphor-icons/react"
import {
  BookOpen,
  ChatDots,
  Handshake,
  Lightbulb,
  Medal,
  RocketLaunch,
  Sparkle,
  ThumbsUp,
  Trophy,
} from "@phosphor-icons/react/ssr"

export type BadgeTone = {
  container: string
  iconBg: string
  icon: string
  progress: string
  chip: string
}

export const BADGE_ICONS: Record<BadgeKey, Icon> = {
  FIRST_VOTE: ThumbsUp,
  FIRST_COMMENT: ChatDots,
  FIRST_IDEA: Lightbulb,
  FIRST_SUCCESS: Sparkle,
  FIRST_RELEASE_READ: BookOpen,
  CONTRIBUTOR_BRONZE: Medal,
  CONTRIBUTOR_SILVER: Medal,
  CONTRIBUTOR_GOLD: Trophy,
  IDEA_FACTORY_BRONZE: RocketLaunch,
  IDEA_FACTORY_SILVER: RocketLaunch,
  IDEA_FACTORY_GOLD: RocketLaunch,
  COMMUNITY_HELPER_BRONZE: Handshake,
  COMMUNITY_HELPER_SILVER: Handshake,
  COMMUNITY_HELPER_GOLD: Handshake,
}

export const DEFAULT_BADGE_TONE: BadgeTone = {
  container: "border-muted/60 bg-muted/30",
  iconBg: "bg-muted/60 text-muted-foreground",
  icon: "text-muted-foreground",
  progress: "bg-muted-foreground/60",
  chip: "bg-muted text-muted-foreground",
}

export const BADGE_TONES: Partial<Record<BadgeKey, BadgeTone>> = {
  FIRST_VOTE: {
    container:
      "border-sky-500/40 bg-gradient-to-br from-sky-500/25 via-blue-500/15 to-indigo-500/20 dark:border-sky-400/50 dark:from-sky-500/30 dark:via-blue-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-sky-500/25 to-indigo-500/25 text-sky-700 dark:text-sky-100",
    icon: "text-sky-700 dark:text-sky-100",
    progress: "bg-gradient-to-r from-sky-500 to-indigo-500",
    chip: "bg-gradient-to-r from-sky-500 to-indigo-500 text-white",
  },
  FIRST_COMMENT: {
    container:
      "border-violet-500/40 bg-gradient-to-br from-violet-500/25 via-fuchsia-500/15 to-pink-500/20 dark:border-violet-400/50 dark:from-violet-500/30 dark:via-fuchsia-500/20 dark:to-pink-500/25",
    iconBg:
      "bg-gradient-to-br from-violet-500/25 to-pink-500/25 text-violet-700 dark:text-violet-100",
    icon: "text-violet-700 dark:text-violet-100",
    progress: "bg-gradient-to-r from-violet-500 to-pink-500",
    chip: "bg-gradient-to-r from-violet-500 to-pink-500 text-white",
  },
  FIRST_IDEA: {
    container:
      "border-amber-500/40 bg-gradient-to-br from-amber-500/25 via-orange-500/15 to-rose-500/20 dark:border-amber-400/50 dark:from-amber-500/30 dark:via-orange-500/20 dark:to-rose-500/25",
    iconBg:
      "bg-gradient-to-br from-amber-500/25 to-rose-500/25 text-amber-700 dark:text-amber-100",
    icon: "text-amber-700 dark:text-amber-100",
    progress: "bg-gradient-to-r from-amber-500 to-rose-500",
    chip: "bg-gradient-to-r from-amber-500 to-rose-500 text-white",
  },
  FIRST_SUCCESS: {
    container:
      "border-emerald-500/40 bg-gradient-to-br from-emerald-500/25 via-teal-500/15 to-cyan-500/20 dark:border-emerald-400/50 dark:from-emerald-500/30 dark:via-teal-500/20 dark:to-cyan-500/25",
    iconBg:
      "bg-gradient-to-br from-emerald-500/25 to-cyan-500/25 text-emerald-700 dark:text-emerald-100",
    icon: "text-emerald-700 dark:text-emerald-100",
    progress: "bg-gradient-to-r from-emerald-500 to-cyan-500",
    chip: "bg-gradient-to-r from-emerald-500 to-cyan-500 text-white",
  },
  FIRST_RELEASE_READ: {
    container:
      "border-cyan-500/40 bg-gradient-to-br from-cyan-500/25 via-sky-500/15 to-indigo-500/20 dark:border-cyan-400/50 dark:from-cyan-500/30 dark:via-sky-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-cyan-500/25 to-indigo-500/25 text-cyan-700 dark:text-cyan-100",
    icon: "text-cyan-700 dark:text-cyan-100",
    progress: "bg-gradient-to-r from-cyan-500 to-indigo-500",
    chip: "bg-gradient-to-r from-cyan-500 to-indigo-500 text-white",
  },
  CONTRIBUTOR_BRONZE: {
    container:
      "border-orange-500/40 bg-gradient-to-br from-orange-500/25 via-amber-500/15 to-rose-500/20 dark:border-orange-400/50 dark:from-orange-500/30 dark:via-amber-500/20 dark:to-rose-500/25",
    iconBg:
      "bg-gradient-to-br from-orange-500/25 to-rose-500/25 text-orange-700 dark:text-orange-100",
    icon: "text-orange-700 dark:text-orange-100",
    progress: "bg-gradient-to-r from-orange-500 to-rose-500",
    chip: "bg-gradient-to-r from-orange-500 to-rose-500 text-white",
  },
  CONTRIBUTOR_SILVER: {
    container:
      "border-slate-400/50 bg-gradient-to-br from-slate-200/80 via-slate-400/30 to-cyan-400/20 dark:border-slate-400/60 dark:from-slate-500/30 dark:via-slate-400/20 dark:to-cyan-400/20",
    iconBg:
      "bg-gradient-to-br from-slate-400/30 to-cyan-400/30 text-slate-700 dark:text-slate-100",
    icon: "text-slate-700 dark:text-slate-100",
    progress: "bg-gradient-to-r from-slate-500 to-cyan-500",
    chip: "bg-gradient-to-r from-slate-500 to-cyan-500 text-white",
  },
  CONTRIBUTOR_GOLD: {
    container:
      "border-yellow-500/50 bg-gradient-to-br from-yellow-400/30 via-amber-500/20 to-orange-500/20 dark:border-yellow-400/60 dark:from-yellow-400/35 dark:via-amber-500/25 dark:to-orange-500/25",
    iconBg:
      "bg-gradient-to-br from-yellow-400/35 to-orange-500/25 text-yellow-800 dark:text-yellow-100",
    icon: "text-yellow-800 dark:text-yellow-100",
    progress: "bg-gradient-to-r from-yellow-400 to-orange-500",
    chip: "bg-gradient-to-r from-yellow-400 to-orange-500 text-amber-950",
  },
  IDEA_FACTORY_BRONZE: {
    container:
      "border-rose-500/40 bg-gradient-to-br from-rose-500/25 via-orange-500/15 to-amber-500/20 dark:border-rose-400/50 dark:from-rose-500/30 dark:via-orange-500/20 dark:to-amber-500/25",
    iconBg:
      "bg-gradient-to-br from-rose-500/25 to-amber-500/25 text-rose-700 dark:text-rose-100",
    icon: "text-rose-700 dark:text-rose-100",
    progress: "bg-gradient-to-r from-rose-500 to-amber-500",
    chip: "bg-gradient-to-r from-rose-500 to-amber-500 text-white",
  },
  IDEA_FACTORY_SILVER: {
    container:
      "border-fuchsia-500/40 bg-gradient-to-br from-fuchsia-500/25 via-indigo-500/15 to-sky-500/20 dark:border-fuchsia-400/50 dark:from-fuchsia-500/30 dark:via-indigo-500/20 dark:to-sky-500/25",
    iconBg:
      "bg-gradient-to-br from-fuchsia-500/25 to-sky-500/25 text-fuchsia-700 dark:text-fuchsia-100",
    icon: "text-fuchsia-700 dark:text-fuchsia-100",
    progress: "bg-gradient-to-r from-fuchsia-500 to-sky-500",
    chip: "bg-gradient-to-r from-fuchsia-500 to-sky-500 text-white",
  },
  IDEA_FACTORY_GOLD: {
    container:
      "border-purple-500/40 bg-gradient-to-br from-purple-500/25 via-pink-500/15 to-indigo-500/20 dark:border-purple-400/50 dark:from-purple-500/30 dark:via-pink-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-purple-500/25 to-indigo-500/25 text-purple-700 dark:text-purple-100",
    icon: "text-purple-700 dark:text-purple-100",
    progress: "bg-gradient-to-r from-purple-500 to-indigo-500",
    chip: "bg-gradient-to-r from-purple-500 to-indigo-500 text-white",
  },
  COMMUNITY_HELPER_BRONZE: {
    container:
      "border-emerald-500/40 bg-gradient-to-br from-emerald-500/25 via-lime-500/15 to-amber-400/20 dark:border-emerald-400/50 dark:from-emerald-500/30 dark:via-lime-500/20 dark:to-amber-400/25",
    iconBg:
      "bg-gradient-to-br from-emerald-500/25 to-lime-500/25 text-emerald-700 dark:text-emerald-100",
    icon: "text-emerald-700 dark:text-emerald-100",
    progress: "bg-gradient-to-r from-emerald-500 to-lime-500",
    chip: "bg-gradient-to-r from-emerald-500 to-lime-500 text-white",
  },
  COMMUNITY_HELPER_SILVER: {
    container:
      "border-teal-500/40 bg-gradient-to-br from-teal-500/25 via-sky-500/15 to-indigo-500/20 dark:border-teal-400/50 dark:from-teal-500/30 dark:via-sky-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-teal-500/25 to-indigo-500/25 text-teal-700 dark:text-teal-100",
    icon: "text-teal-700 dark:text-teal-100",
    progress: "bg-gradient-to-r from-teal-500 to-indigo-500",
    chip: "bg-gradient-to-r from-teal-500 to-indigo-500 text-white",
  },
  COMMUNITY_HELPER_GOLD: {
    container:
      "border-green-500/40 bg-gradient-to-br from-green-500/25 via-emerald-500/15 to-cyan-500/20 dark:border-green-400/50 dark:from-green-500/30 dark:via-emerald-500/20 dark:to-cyan-500/25",
    iconBg:
      "bg-gradient-to-br from-green-500/25 to-cyan-500/25 text-green-700 dark:text-green-100",
    icon: "text-green-700 dark:text-green-100",
    progress: "bg-gradient-to-r from-green-500 to-cyan-500",
    chip: "bg-gradient-to-r from-green-500 to-cyan-500 text-white",
  },
}

export function getBadgeTone(key: BadgeKey) {
  return BADGE_TONES[key] ?? DEFAULT_BADGE_TONE
}
