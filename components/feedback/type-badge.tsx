"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Bug, Lightbulb, Sparkles, HelpCircle } from "lucide-react";

import type { FeedbackType } from "@prisma/client";

import { cn } from "@/lib/utils";

const TYPE_CONFIG: Record<
  FeedbackType,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    className: string;
    bgClassName: string;
  }
> = {
  BUG: {
    label: "Bug",
    icon: Bug,
    className: "text-type-bug",
    bgClassName: "bg-type-bug/10 border-type-bug/20",
  },
  FEATURE: {
    label: "Feature",
    icon: Lightbulb,
    className: "text-type-feature",
    bgClassName: "bg-type-feature/10 border-type-feature/20",
  },
  IMPROVEMENT: {
    label: "Improvement",
    icon: Sparkles,
    className: "text-type-improvement",
    bgClassName: "bg-type-improvement/10 border-type-improvement/20",
  },
  OTHER: {
    label: "Other",
    icon: HelpCircle,
    className: "text-type-other",
    bgClassName: "bg-type-other/10 border-type-other/20",
  },
};

export function TypeBadge({
  type,
  showIcon = true,
  animate = true,
}: {
  type: FeedbackType;
  showIcon?: boolean;
  animate?: boolean;
}) {
  const config = TYPE_CONFIG[type];
  const Icon = config.icon;

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
        config.bgClassName,
        config.className
      )}
    >
      {showIcon && <Icon className="h-3 w-3" />}
      {config.label}
    </span>
  );

  if (animate) {
    return (
      <motion.span
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
      >
        {badge}
      </motion.span>
    );
  }

  return badge;
}
