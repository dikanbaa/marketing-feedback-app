import type { PlatformServiceStatus } from "@prisma/client";

export const PLATFORM_SERVICE_STATUS_OPTIONS = [
  {
    value: "OPERATIONAL",
    label: "Operational",
    description: "All systems are operating normally.",
  },
  {
    value: "DEGRADED",
    label: "Degraded performance",
    description: "Some features are slower or intermittent.",
  },
  {
    value: "PARTIAL_OUTAGE",
    label: "Partial outage",
    description: "Some functionality is unavailable.",
  },
  {
    value: "MAJOR_OUTAGE",
    label: "Major outage",
    description: "Service is unavailable or severely impacted.",
  },
  {
    value: "MAINTENANCE",
    label: "Maintenance",
    description: "We're performing scheduled maintenance.",
  },
] as const satisfies Array<{
  value: PlatformServiceStatus;
  label: string;
  description: string;
}>;

export const PLATFORM_SERVICE_STATUS_LABELS: Record<PlatformServiceStatus, string> = {
  OPERATIONAL: "Operational",
  DEGRADED: "Degraded performance",
  PARTIAL_OUTAGE: "Partial outage",
  MAJOR_OUTAGE: "Major outage",
  MAINTENANCE: "Maintenance",
};

export const PLATFORM_SERVICE_STATUS_DESCRIPTIONS: Record<
  PlatformServiceStatus,
  string
> = {
  OPERATIONAL: "All systems are operating normally.",
  DEGRADED: "Some features are slower or intermittent.",
  PARTIAL_OUTAGE: "Some functionality is unavailable.",
  MAJOR_OUTAGE: "Service is unavailable or severely impacted.",
  MAINTENANCE: "We're performing scheduled maintenance.",
};
