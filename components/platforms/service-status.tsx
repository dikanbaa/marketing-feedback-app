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
      "border-service-operational/25 bg-service-operational/8 text-foreground dark:border-service-operational/40 dark:bg-service-operational/10",
    badgeClassName:
      "border-service-operational/35 bg-service-operational/12 text-service-operational dark:border-service-operational/45 dark:bg-service-operational/15",
    iconClassName: "text-service-operational",
  },
  DEGRADED: {
    Icon: AlertTriangle,
    panelClassName:
      "border-service-degraded/25 bg-service-degraded/8 text-foreground dark:border-service-degraded/40 dark:bg-service-degraded/10",
    badgeClassName:
      "border-service-degraded/35 bg-service-degraded/12 text-service-degraded dark:border-service-degraded/45 dark:bg-service-degraded/15",
    iconClassName: "text-service-degraded",
  },
  PARTIAL_OUTAGE: {
    Icon: AlertCircle,
    panelClassName:
      "border-service-partial-outage/25 bg-service-partial-outage/8 text-foreground dark:border-service-partial-outage/40 dark:bg-service-partial-outage/10",
    badgeClassName:
      "border-service-partial-outage/35 bg-service-partial-outage/12 text-service-partial-outage dark:border-service-partial-outage/45 dark:bg-service-partial-outage/15",
    iconClassName: "text-service-partial-outage",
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
      "border-service-maintenance/25 bg-service-maintenance/8 text-foreground dark:border-service-maintenance/40 dark:bg-service-maintenance/10",
    badgeClassName:
      "border-service-maintenance/35 bg-service-maintenance/12 text-service-maintenance dark:border-service-maintenance/45 dark:bg-service-maintenance/15",
    iconClassName: "text-service-maintenance",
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
