"use client";

import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import type { PlatformServiceStatus } from "@prisma/client";

import { PLATFORM_SERVICE_STATUS_LABELS } from "@/lib/platform-service-status";
import { ConfigBadge } from "@/components/feedback/config-badge";

type ServiceStatusStyle = {
  Icon: LucideIcon;
  panelClassName: string;
  badgeClassName: string;
  iconClassName: string;
};

export const SERVICE_STATUS_STYLES: Record<PlatformServiceStatus, ServiceStatusStyle> = {
  OPERATIONAL: {
    Icon: CheckCircle2,
    panelClassName:
      "border-emerald-200/80 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-100",
    badgeClassName:
      "border-emerald-300/70 bg-emerald-100/80 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-900/40 dark:text-emerald-100",
    iconClassName: "text-emerald-600 dark:text-emerald-300",
  },
  DEGRADED: {
    Icon: AlertTriangle,
    panelClassName:
      "border-amber-200/80 bg-amber-50/70 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100",
    badgeClassName:
      "border-amber-300/70 bg-amber-100/80 text-amber-900 dark:border-amber-500/60 dark:bg-amber-900/40 dark:text-amber-100",
    iconClassName: "text-amber-600 dark:text-amber-300",
  },
  PARTIAL_OUTAGE: {
    Icon: AlertCircle,
    panelClassName:
      "border-orange-200/80 bg-orange-50/70 text-orange-900 dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-100",
    badgeClassName:
      "border-orange-300/70 bg-orange-100/80 text-orange-900 dark:border-orange-500/60 dark:bg-orange-900/40 dark:text-orange-100",
    iconClassName: "text-orange-600 dark:text-orange-300",
  },
  MAJOR_OUTAGE: {
    Icon: AlertOctagon,
    panelClassName:
      "border-destructive/40 bg-destructive/10 text-destructive dark:border-destructive/60 dark:bg-destructive/20",
    badgeClassName:
      "border-destructive/40 bg-destructive/15 text-destructive dark:border-destructive/60 dark:bg-destructive/30",
    iconClassName: "text-destructive",
  },
  MAINTENANCE: {
    Icon: Wrench,
    panelClassName:
      "border-blue-200/80 bg-blue-50/70 text-blue-900 dark:border-blue-500/40 dark:bg-blue-950/40 dark:text-blue-100",
    badgeClassName:
      "border-blue-300/70 bg-blue-100/80 text-blue-900 dark:border-blue-500/60 dark:bg-blue-900/40 dark:text-blue-100",
    iconClassName: "text-blue-600 dark:text-blue-300",
  },
};

type ServiceStatusBadgeConfig = {
  label: string;
  icon: LucideIcon;
  className: string;
  bgClassName: string;
  iconClassName?: string;
};

const SERVICE_STATUS_BADGE_CONFIG: Record<PlatformServiceStatus, ServiceStatusBadgeConfig> = {
  OPERATIONAL: {
    label: PLATFORM_SERVICE_STATUS_LABELS.OPERATIONAL,
    icon: SERVICE_STATUS_STYLES.OPERATIONAL.Icon,
    className: SERVICE_STATUS_STYLES.OPERATIONAL.badgeClassName,
    bgClassName: "",
    iconClassName: SERVICE_STATUS_STYLES.OPERATIONAL.iconClassName,
  },
  DEGRADED: {
    label: PLATFORM_SERVICE_STATUS_LABELS.DEGRADED,
    icon: SERVICE_STATUS_STYLES.DEGRADED.Icon,
    className: SERVICE_STATUS_STYLES.DEGRADED.badgeClassName,
    bgClassName: "",
    iconClassName: SERVICE_STATUS_STYLES.DEGRADED.iconClassName,
  },
  PARTIAL_OUTAGE: {
    label: PLATFORM_SERVICE_STATUS_LABELS.PARTIAL_OUTAGE,
    icon: SERVICE_STATUS_STYLES.PARTIAL_OUTAGE.Icon,
    className: SERVICE_STATUS_STYLES.PARTIAL_OUTAGE.badgeClassName,
    bgClassName: "",
    iconClassName: SERVICE_STATUS_STYLES.PARTIAL_OUTAGE.iconClassName,
  },
  MAJOR_OUTAGE: {
    label: PLATFORM_SERVICE_STATUS_LABELS.MAJOR_OUTAGE,
    icon: SERVICE_STATUS_STYLES.MAJOR_OUTAGE.Icon,
    className: SERVICE_STATUS_STYLES.MAJOR_OUTAGE.badgeClassName,
    bgClassName: "",
    iconClassName: SERVICE_STATUS_STYLES.MAJOR_OUTAGE.iconClassName,
  },
  MAINTENANCE: {
    label: PLATFORM_SERVICE_STATUS_LABELS.MAINTENANCE,
    icon: SERVICE_STATUS_STYLES.MAINTENANCE.Icon,
    className: SERVICE_STATUS_STYLES.MAINTENANCE.badgeClassName,
    bgClassName: "",
    iconClassName: SERVICE_STATUS_STYLES.MAINTENANCE.iconClassName,
  },
};

export function ServiceStatusBadge({
  status,
  className,
  showIcon = true,
}: {
  status: PlatformServiceStatus;
  className?: string;
  showIcon?: boolean;
}) {
  return (
    <ConfigBadge
      value={status}
      config={SERVICE_STATUS_BADGE_CONFIG}
      showIcon={showIcon}
      animate={false}
      className={className}
    />
  );
}
