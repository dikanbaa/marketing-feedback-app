"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Plus,
  Trophy,
  Wrench,
} from "lucide-react";

import type { PlatformServiceStatus } from "@prisma/client";

import {
  PLATFORM_SERVICE_STATUS_DESCRIPTIONS,
  PLATFORM_SERVICE_STATUS_LABELS,
} from "@/lib/platform-service-status";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PlatformDescription } from "./platform-description";
import {
  PlatformTabs,
  type FeedbackItem,
  type FaqItem,
  type PlatformTabValue,
} from "./platform-tabs";

type PlatformViewProps = {
  platform: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    color: string | null;
    serviceStatus: PlatformServiceStatus;
    serviceStatusMessage: string | null;
  };
  feedbackItems: FeedbackItem[];
  canVote: boolean;
  faqs: FaqItem[];
  manageFaqsHref?: string;
  userGuideHref?: string;
};

const STATUS_STYLES: Record<
  PlatformServiceStatus,
  {
    Icon: React.ComponentType<{ className?: string }>;
    panelClassName: string;
    badgeClassName: string;
    iconClassName: string;
  }
> = {
  OPERATIONAL: {
    Icon: AlertCircle,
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

export function PlatformView({
  platform,
  feedbackItems,
  canVote,
  faqs,
  manageFaqsHref,
  userGuideHref,
}: PlatformViewProps) {
  const [activeTab, setActiveTab] = React.useState<PlatformTabValue>("feedback");
  const statusConfig = STATUS_STYLES[platform.serviceStatus];
  const statusLabel = PLATFORM_SERVICE_STATUS_LABELS[platform.serviceStatus];
  const statusMessage =
    platform.serviceStatusMessage?.trim() ||
    PLATFORM_SERVICE_STATUS_DESCRIPTIONS[platform.serviceStatus];

  const submitConfig =
    activeTab === "success"
      ? {
          label: "Add Success Story",
          href: `/platforms/${platform.slug}/submit?type=success`,
          Icon: Trophy,
        }
      : {
          label: "Submit feedback",
          href: `/platforms/${platform.slug}/submit`,
          Icon: Plus,
        };

  return (
    <div className="space-y-8">
      {platform.serviceStatus === "OPERATIONAL" ? null : (
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm",
            statusConfig.panelClassName
          )}
        >
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-white/70 dark:bg-black/20">
            <statusConfig.Icon className={cn("h-4 w-4", statusConfig.iconClassName)} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">Service status</span>
              <Badge variant="outline" className={statusConfig.badgeClassName}>
                {statusLabel}
              </Badge>
            </div>
            <p className="text-sm">{statusMessage}</p>
          </div>
        </div>
      )}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{platform.name}</h1>
            {platform.color && (
              <span
                className="h-3 w-3 rounded-full ring-2 ring-background"
                style={{ backgroundColor: platform.color }}
              />
            )}
          </div>
          <PlatformDescription
            description={platform.description ?? "Feedback and ideas"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {userGuideHref ? (
            <Button asChild size="lg" variant="secondary" className="gap-2">
              <Link
                href={userGuideHref}
                prefetch={false}
                target="_blank"
                rel="noreferrer"
              >
                <BookOpen className="h-4 w-4" />
                User guide
              </Link>
            </Button>
          ) : null}
          <Button asChild size="lg" variant="elegant" className="group gap-2">
            <Link href={submitConfig.href}>
              <submitConfig.Icon className="h-4 w-4" />
              {submitConfig.label}
            </Link>
          </Button>
        </div>
      </div>

      <PlatformTabs
        feedbackItems={feedbackItems}
        canVote={canVote}
        faqs={faqs}
        platformSlug={platform.slug}
        manageFaqsHref={manageFaqsHref}
        value={activeTab}
        onValueChange={setActiveTab}
      />
    </div>
  );
}
