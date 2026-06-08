"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookOpen, Map, Plus, Trophy } from "lucide-react";

import type { PlatformServiceStatus, FeedbackStatus } from "@prisma/client";

import { PLATFORM_SERVICE_STATUS_DESCRIPTIONS } from "@/lib/platform-service-status";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MarkdownPreview } from "@/components/markdown/markdown-preview";
import {
  SERVICE_STATUS_STYLES,
  ServiceStatusBadge,
} from "@/components/platforms/service-status";
import { PlatformDescription } from "./platform-description";
import {
  PlatformTabs,
  type FeedbackItem,
  type FeedbackSort,
  type FeedbackView,
  type FaqItem,
  type PaginationState,
  type PlatformTabValue,
  type ReleaseNote,
  type ReleaseNoteError,
} from "./platform-tabs";

type PlatformViewProps = {
  platform: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    color: string | null;
    serviceStatus: PlatformServiceStatus;
    serviceStatusTitle: string | null;
    serviceStatusMessage: string | null;
  };
  standardFeedbackItems: FeedbackItem[];
  successFeedbackItems: FeedbackItem[];
  standardPagination: PaginationState;
  successPagination: PaginationState;
  feedbackView: FeedbackView;
  feedbackSort: FeedbackSort;
  feedbackCounts: { active: number; completed: number; closed: number };
  canVote: boolean;
  isAdmin?: boolean;
  currentUserId?: string | null;
  faqs: FaqItem[];
  releaseNotes: ReleaseNote[];
  releaseNoteRepos: string[];
  releaseNoteErrors: ReleaseNoteError[];
  releaseReadIds: string[];
  canMarkReleaseRead: boolean;
  searchQuery: string;
  activeTab: PlatformTabValue;
  manageFaqsHref?: string;
  userGuideHref?: string;
  platformLabels?: { name: string; color: string }[];
  activeLabel?: string;
  activeStatus?: FeedbackStatus;
  authorOptions?: { id: string; name: string }[];
  activeAuthorIds?: string[];
  hasPublishedRoadmap?: boolean;
};

export function PlatformView({
  platform,
  standardFeedbackItems,
  successFeedbackItems,
  standardPagination,
  successPagination,
  feedbackView,
  feedbackSort,
  feedbackCounts,
  canVote,
  isAdmin,
  currentUserId,
  faqs,
  releaseNotes,
  releaseNoteRepos,
  releaseNoteErrors,
  releaseReadIds,
  canMarkReleaseRead,
  searchQuery,
  activeTab,
  manageFaqsHref,
  userGuideHref,
  platformLabels,
  activeLabel,
  activeStatus,
  authorOptions,
  activeAuthorIds,
  hasPublishedRoadmap,
}: PlatformViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();
  const [optimisticTab, setOptimisticTab] = React.useState<PlatformTabValue>(activeTab);
  const statusConfig = SERVICE_STATUS_STYLES[platform.serviceStatus];
  const statusTitle = platform.serviceStatusTitle?.trim();
  const statusMessage =
    platform.serviceStatusMessage?.trim() ||
    PLATFORM_SERVICE_STATUS_DESCRIPTIONS[platform.serviceStatus];

  React.useEffect(() => {
    setOptimisticTab(activeTab);
  }, [activeTab]);

  const submitConfig =
    optimisticTab === "success"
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

  const handleTabChange = (nextValue: PlatformTabValue) => {
    if (nextValue === optimisticTab) return;
    setOptimisticTab(nextValue);
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", nextValue);
      params.delete("page");
      const queryString = params.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname);
    });
  };

  const isTabLoading = isPending && optimisticTab !== activeTab;

  return (
    <div className="space-y-8">
      {platform.serviceStatus === "OPERATIONAL" ? null : (
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm",
            statusConfig.panelClassName
          )}
        >
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-card/70 dark:bg-card/20">
            <statusConfig.Icon className={cn("h-4 w-4", statusConfig.iconClassName)} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">Service status</span>
              <ServiceStatusBadge status={platform.serviceStatus} showIcon={false} />
            </div>
            {statusTitle ? <div className="text-sm font-semibold">{statusTitle}</div> : null}
            <MarkdownPreview
              content={statusMessage}
              className="text-sm text-inherit prose-a:text-primary prose-p:leading-relaxed prose-p:my-0"
            />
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
          {hasPublishedRoadmap ? (
            <Button asChild size="lg" variant="outline" className="gap-2">
              <Link href={`/platforms/${platform.slug}/roadmap`} prefetch={false}>
                <Map className="h-4 w-4" />
                View Roadmap
              </Link>
            </Button>
          ) : null}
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
        standardItems={standardFeedbackItems}
        successItems={successFeedbackItems}
        standardPagination={standardPagination}
        successPagination={successPagination}
        feedbackView={feedbackView}
        feedbackSort={feedbackSort}
        feedbackCounts={feedbackCounts}
        canVote={canVote}
        isAdmin={isAdmin}
        currentUserId={currentUserId}
        faqs={faqs}
        releaseNotes={releaseNotes}
        releaseNoteRepos={releaseNoteRepos}
        releaseNoteErrors={releaseNoteErrors}
        releaseReadIds={releaseReadIds}
        canMarkReleaseRead={canMarkReleaseRead}
        platformSlug={platform.slug}
        platformId={platform.id}
        platformName={platform.name}
        manageFaqsHref={manageFaqsHref}
        searchQuery={searchQuery}
        value={optimisticTab}
        loadedValue={activeTab}
        isLoading={isTabLoading}
        onValueChange={handleTabChange}
        platformLabels={platformLabels ?? []}
        activeLabel={activeLabel ?? ""}
        activeStatus={activeStatus}
        authorOptions={authorOptions ?? []}
        activeAuthorIds={activeAuthorIds ?? []}
      />
    </div>
  );
}
