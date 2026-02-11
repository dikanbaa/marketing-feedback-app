"use client";

import * as React from "react";
import {
  Activity,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Rocket,
  ShieldCheck,
  Wrench,
  XCircle,
} from "lucide-react";

import type { FeedbackStatus } from "@prisma/client";

import { ConfigBadge } from "@/components/feedback/config-badge";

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
    icon: Activity,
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
    label: "Will Not Implement",
    icon: XCircle,
    className: "text-status-declined",
    bgClassName: "bg-status-declined/10 border-status-declined/20",
  },
  NOT_A_BUG: {
    label: "Expected Behavior",
    icon: ShieldCheck,
    className: "text-status-not-a-bug",
    bgClassName: "bg-status-not-a-bug/10 border-status-not-a-bug/20",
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
  return (
    <ConfigBadge
      value={status}
      config={STATUS_CONFIG}
      showIcon={showIcon}
      animate={animate}
    />
  );
}
