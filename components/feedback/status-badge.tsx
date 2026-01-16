"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Loader2,
  Rocket,
  Wrench,
  XCircle,
} from "lucide-react";

import type { FeedbackStatus } from "@prisma/client";

import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<
  FeedbackStatus,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    className: string;
    bgClassName: string;
  }
> = {
  NEW: {
    label: "New",
    icon: Circle,
    className: "text-status-new",
    bgClassName: "bg-status-new/10 border-status-new/20",
  },
  UNDER_REVIEW: {
    label: "Under review",
    icon: Eye,
    className: "text-status-review",
    bgClassName: "bg-status-review/10 border-status-review/20",
  },
  PLANNED: {
    label: "Planned",
    icon: Clock,
    className: "text-status-planned",
    bgClassName: "bg-status-planned/10 border-status-planned/20",
  },
  IN_PROGRESS: {
    label: "In progress",
    icon: Loader2,
    className: "text-status-progress",
    bgClassName: "bg-status-progress/10 border-status-progress/20",
  },
  COMPLETED: {
    label: "Completed",
    icon: CheckCircle2,
    className: "text-status-completed",
    bgClassName: "bg-status-completed/10 border-status-completed/20",
  },
  FIXED: {
    label: "Fixed",
    icon: Wrench,
    className: "text-status-fixed",
    bgClassName: "bg-status-fixed/10 border-status-fixed/20",
  },
  SHIPPED: {
    label: "Shipped",
    icon: Rocket,
    className: "text-status-shipped",
    bgClassName: "bg-status-shipped/10 border-status-shipped/20",
  },
  DECLINED: {
    label: "Declined",
    icon: XCircle,
    className: "text-status-declined",
    bgClassName: "bg-status-declined/10 border-status-declined/20",
  },
};

export function StatusBadge({
  status,
  showIcon = true,
  animate = true,
}: {
  status: FeedbackStatus;
  showIcon?: boolean;
  animate?: boolean;
}) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  const isInProgress = status === "IN_PROGRESS";

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
        config.bgClassName,
        config.className
      )}
    >
      {showIcon && (
        <Icon
          className={cn(
            "h-3 w-3",
            isInProgress && "animate-spin"
          )}
        />
      )}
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
