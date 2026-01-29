"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Clock, Lightbulb, MessageCircle, Sparkles, Star } from "lucide-react";

import { cn } from "@/lib/utils";
import { SUCCESS_SUBTYPE_LABELS, type SuccessSubtype } from "@/lib/feedback/success-subtype";

type SuccessSubtypeStyle = {
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  badgeClassName: string;
  cardClassName: string;
  iconWrapperClassName: string;
  iconClassName: string;
  glowClassName: string;
};

const SUCCESS_SUBTYPE_STYLES: Record<SuccessSubtype, SuccessSubtypeStyle> = {
  SUCCESS_STORY: {
    icon: Sparkles,
    description: "A win worth celebrating and learning from.",
    badgeClassName:
      "border-chart-2/30 text-chart-2 bg-gradient-to-r from-chart-2/25 via-chart-2/10 to-transparent",
    cardClassName:
      "border-chart-2/20 bg-gradient-to-br from-chart-2/10 via-transparent to-transparent",
    iconWrapperClassName: "border-chart-2/20 bg-chart-2/10 text-chart-2",
    iconClassName: "text-chart-2",
    glowClassName:
      "bg-gradient-to-br from-chart-2/25 via-chart-2/10 to-transparent",
  },
  TIME_SAVED: {
    icon: Clock,
    description: "Time saved, clicks reduced, flow improved.",
    badgeClassName:
      "border-chart-3/30 text-chart-3 bg-gradient-to-r from-chart-3/25 via-chart-3/10 to-transparent",
    cardClassName:
      "border-chart-3/20 bg-gradient-to-br from-chart-3/10 via-transparent to-transparent",
    iconWrapperClassName: "border-chart-3/20 bg-chart-3/10 text-chart-3",
    iconClassName: "text-chart-3",
    glowClassName:
      "bg-gradient-to-br from-chart-3/25 via-chart-3/10 to-transparent",
  },
  BEST_FEATURE: {
    icon: Star,
    description: "The feature you can’t live without.",
    badgeClassName:
      "border-chart-5/30 text-chart-5 bg-gradient-to-r from-chart-5/25 via-chart-5/10 to-transparent",
    cardClassName:
      "border-chart-5/20 bg-gradient-to-br from-chart-5/10 via-transparent to-transparent",
    iconWrapperClassName: "border-chart-5/20 bg-chart-5/10 text-chart-5",
    iconClassName: "text-chart-5",
    glowClassName:
      "bg-gradient-to-br from-chart-5/25 via-chart-5/10 to-transparent",
  },
  TIPS: {
    icon: Lightbulb,
    description: "Tips, tricks, or pro workflows to share.",
    badgeClassName:
      "border-chart-1/30 text-chart-1 bg-gradient-to-r from-chart-1/25 via-chart-1/10 to-transparent",
    cardClassName:
      "border-chart-1/20 bg-gradient-to-br from-chart-1/10 via-transparent to-transparent",
    iconWrapperClassName: "border-chart-1/20 bg-chart-1/10 text-chart-1",
    iconClassName: "text-chart-1",
    glowClassName:
      "bg-gradient-to-br from-chart-1/25 via-chart-1/10 to-transparent",
  },
  OTHER: {
    icon: MessageCircle,
    description: "Anything else delightful to share.",
    badgeClassName:
      "border-type-other/30 text-type-other bg-gradient-to-r from-type-other/20 via-type-other/10 to-transparent",
    cardClassName:
      "border-type-other/20 bg-gradient-to-br from-type-other/10 via-transparent to-transparent",
    iconWrapperClassName: "border-type-other/20 bg-type-other/10 text-type-other",
    iconClassName: "text-type-other",
    glowClassName:
      "bg-gradient-to-br from-type-other/20 via-type-other/10 to-transparent",
  },
};

const badgeSizes = {
  sm: "px-2 py-0.5 text-[11px] gap-1",
  md: "px-2.5 py-1 text-xs gap-1.5",
  lg: "px-3 py-1.5 text-sm gap-2",
} as const;

const iconSizes = {
  sm: "h-3 w-3",
  md: "h-3.5 w-3.5",
  lg: "h-4 w-4",
} as const;

export function SuccessSubtypeBadge({
  subtype,
  size = "sm",
  animate = true,
  className,
}: {
  subtype: SuccessSubtype;
  size?: keyof typeof badgeSizes;
  animate?: boolean;
  className?: string;
}) {
  const config = SUCCESS_SUBTYPE_STYLES[subtype];
  const Icon = config.icon;

  const badge = (
    <span
      className={cn(
        "group relative inline-flex items-center rounded-full border font-medium transition-all",
        badgeSizes[size],
        config.badgeClassName,
        animate && "animate-gradient",
        className
      )}
    >
      <span
        className={cn(
          "absolute inset-0 -z-10 rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100",
          config.glowClassName
        )}
      />
      <Icon className={cn("shrink-0", iconSizes[size])} />
      <span>{SUCCESS_SUBTYPE_LABELS[subtype]}</span>
    </span>
  );

  if (!animate) return badge;

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
    >
      {badge}
    </motion.span>
  );
}

export function SuccessSubtypeOption({
  subtype,
  isSelected,
  onSelect,
  className,
}: {
  subtype: SuccessSubtype;
  isSelected: boolean;
  onSelect: (value: SuccessSubtype) => void;
  className?: string;
}) {
  const config = SUCCESS_SUBTYPE_STYLES[subtype];
  const Icon = config.icon;

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(subtype)}
      aria-pressed={isSelected}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "group relative overflow-hidden rounded-xl border p-3 text-left transition-all duration-200",
        isSelected
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border bg-card hover:border-primary/30 hover:shadow-sm",
        config.cardClassName,
        className
      )}
    >
      <span
        className={cn(
          "absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100",
          config.glowClassName
        )}
      />
      <span className="relative flex items-start gap-3">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
            config.iconWrapperClassName
          )}
        >
          <Icon className={cn("h-4 w-4", config.iconClassName)} />
        </span>
        <span className="space-y-1">
          <span className="text-sm font-semibold text-foreground">
            {SUCCESS_SUBTYPE_LABELS[subtype]}
          </span>
          <span className="block text-xs text-muted-foreground">
            {config.description}
          </span>
        </span>
      </span>
      {isSelected && (
        <motion.span
          layoutId="success-subtype-selected"
          className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-primary"
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
        />
      )}
    </motion.button>
  );
}
