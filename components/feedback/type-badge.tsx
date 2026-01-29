"use client";

import * as React from "react";
import { Bug, Lightbulb, Sparkles, HelpCircle, Trophy } from "lucide-react";

import type { FeedbackType } from "@prisma/client";

import { ConfigBadge } from "@/components/feedback/config-badge";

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
  SUCCESS: {
    label: "Success",
    icon: Trophy,
    className: "text-type-success",
    bgClassName: "bg-type-success/10 border-type-success/20",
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
  return (
    <ConfigBadge
      value={type}
      config={TYPE_CONFIG}
      showIcon={showIcon}
      animate={animate}
    />
  );
}
