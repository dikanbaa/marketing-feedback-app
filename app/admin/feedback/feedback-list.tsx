"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowUpDown,
  Calendar,
  Copy,
  Filter,
  Loader2,
  MessageSquareText,
  TrendingUp,
  User,
  X,
} from "lucide-react";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { SuccessSubtypeBadge } from "@/components/feedback/success-subtype-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type SuccessSubtype } from "@/lib/feedback/success-subtype";

type FeedbackItem = {
  id: string;
  title: string;
  status: FeedbackStatus;
  type: FeedbackType;
  successSubtype: SuccessSubtype | null;
  voteScore: number;
  createdAt: Date;
  platform: { name: string; slug: string };
  author: { name: string | null; email: string | null };
  duplicateOf: { id: string } | null;
};

type PlatformOption = {
  id: string;
  name: string;
  slug: string;
};

type FeedbackStats = {
  total: number;
  newCount: number;
  inProgressCount: number;
};

type PaginationState = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
};

const ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY = "pulse:admin:feedback:platform";

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 24,
    },
  },
};

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function FeedbackList({
  feedback,
  platforms,
  selectedPlatformSlug,
  stats,
  pagination,
}: {
  feedback: FeedbackItem[];
  platforms: PlatformOption[];
  selectedPlatformSlug: string | null;
  stats: FeedbackStats;
  pagination: PaginationState;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();
  const queryString = searchParams.toString();
  const returnTo = queryString ? `${pathname}?${queryString}` : pathname;

  const activePlatform = platforms.find(
    (platform) => platform.slug === selectedPlatformSlug
  );
  const hasPlatformFilter = Boolean(activePlatform);
  const selectValue = activePlatform?.slug ?? "all";

  const updatePlatform = React.useCallback(
    (value: string) => {
      try {
        if (value === "all") {
          localStorage.removeItem(ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY);
        } else {
          localStorage.setItem(ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY, value);
        }
      } catch {}
      startTransition(() => {
        const params = new URLSearchParams(searchParams.toString());
        if (value === "all") {
          params.delete("platform");
        } else {
          params.set("platform", value);
        }
        params.delete("page");
        const queryString = params.toString();
        router.replace(queryString ? `${pathname}?${queryString}` : pathname);
      });
    },
    [pathname, router, searchParams, startTransition]
  );

  React.useEffect(() => {
    try {
      if (selectedPlatformSlug) {
        localStorage.setItem(
          ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY,
          selectedPlatformSlug
        );
        return;
      }
      const stored = localStorage.getItem(ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY);
      if (!stored) return;
      if (stored === "all") {
        localStorage.removeItem(ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY);
        return;
      }
      const isValid = platforms.some((platform) => platform.slug === stored);
      if (!isValid) {
        localStorage.removeItem(ADMIN_FEEDBACK_PLATFORM_STORAGE_KEY);
        return;
      }
      updatePlatform(stored);
    } catch {}
  }, [platforms, selectedPlatformSlug, updatePlatform]);

  const emptyTitle = hasPlatformFilter
    ? `No feedback for ${activePlatform?.name ?? "this platform"}.`
    : "No feedback items yet.";
  const emptySubtitle = hasPlatformFilter
    ? "Try another platform or clear the filter."
    : "Once submissions come in, they'll show up here.";

  const paginationItems = React.useMemo(() => {
    if (pagination.pageCount <= 1) return [];
    const pages = [
      1,
      pagination.pageCount,
      pagination.page - 1,
      pagination.page,
      pagination.page + 1,
    ].filter((page) => page >= 1 && page <= pagination.pageCount);
    const uniquePages = Array.from(new Set(pages)).sort((a, b) => a - b);
    const items: Array<number | "ellipsis"> = [];
    for (const page of uniquePages) {
      const last = items[items.length - 1];
      if (typeof last === "number" && page - last > 1) {
        items.push("ellipsis");
      }
      items.push(page);
    }
    return items;
  }, [pagination.page, pagination.pageCount]);

  const pageRange = React.useMemo(() => {
    if (!pagination.total) {
      return { start: 0, end: 0 };
    }
    const start = (pagination.page - 1) * pagination.pageSize + 1;
    const end = Math.min(pagination.total, pagination.page * pagination.pageSize);
    return { start, end };
  }, [pagination.page, pagination.pageSize, pagination.total]);

  const createPageHref = React.useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextPage <= 1) {
        params.delete("page");
      } else {
        params.set("page", String(nextPage));
      }
      const queryString = params.toString();
      return queryString ? `${pathname}?${queryString}` : pathname;
    },
    [pathname, searchParams]
  );

  const handlePageChange = (nextPage: number) => {
    startTransition(() => {
      router.replace(createPageHref(nextPage));
    });
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Header */}
      <motion.div
        variants={itemVariants}
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/10">
              <MessageSquareText className="h-5 w-5 text-chart-2" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Feedback</h1>
          </div>
          <p className="text-muted-foreground">
            Review items, update statuses, and merge duplicates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={selectValue} onValueChange={updatePlatform}>
            <SelectTrigger size="sm" className="min-w-[180px]">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="All platforms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All platforms</SelectItem>
              {platforms.map((platform) => (
                <SelectItem key={platform.id} value={platform.slug}>
                  {platform.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasPlatformFilter ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => updatePlatform("all")}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          ) : null}
          {isPending ? (
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Updating...
            </span>
          ) : null}
        </div>
      </motion.div>

      {/* Stats summary */}
      <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-status-new/10">
              <MessageSquareText className="h-4 w-4 text-status-new" />
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {stats.newCount}
              </p>
              <p className="text-xs text-muted-foreground">New items</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-status-progress/10">
              <ArrowUpDown className="h-4 w-4 text-status-progress" />
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {stats.inProgressCount}
              </p>
              <p className="text-xs text-muted-foreground">In progress</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {stats.total}
              </p>
              <p className="text-xs text-muted-foreground">Total items</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Feedback list */}
      {feedback.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            size="md"
            icon={MessageSquareText}
            iconWrapperClassName="bg-transparent"
            iconClassName="text-muted-foreground/40"
            contentClassName="space-y-1"
          >
            <p className="text-sm text-muted-foreground">{emptyTitle}</p>
            <p className="text-xs text-muted-foreground">{emptySubtitle}</p>
            {hasPlatformFilter ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => updatePlatform("all")}
              >
                Clear filter
              </Button>
            ) : null}
          </EmptyState>
        </motion.div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial={false}
          animate="visible"
          className="space-y-3"
        >
          {feedback.map((f) => (
            <motion.div key={f.id} variants={itemVariants}>
              <Link
                href={`/admin/feedback/${f.id}?from=${encodeURIComponent(returnTo)}`}
                className="group block"
              >
                <div className="relative overflow-hidden rounded-xl border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                  {/* Hover gradient */}
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                  <div className="relative z-10">
                    {/* Top row: title and vote score */}
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="line-clamp-2 text-base font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary">
                        {f.title}
                      </h3>
                      <div className="flex h-8 min-w-[3rem] items-center justify-center gap-1 rounded-lg bg-secondary px-2 text-sm font-medium tabular-nums">
                        <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{f.voteScore}</span>
                      </div>
                    </div>

                    {/* Badges row */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {f.type !== "SUCCESS" ? <StatusBadge status={f.status} animate={false} /> : null}
                      <TypeBadge type={f.type} animate={false} />
                      {f.type === "SUCCESS" && f.successSubtype ? (
                        <SuccessSubtypeBadge
                          subtype={f.successSubtype}
                          size="sm"
                          animate={false}
                        />
                      ) : null}
                      {f.duplicateOf && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                          <Copy className="h-3 w-3" />
                          Duplicate
                        </span>
                      )}
                    </div>

                    {/* Meta row */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground/80">
                        {f.platform.name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3 w-3" />
                        {f.author.name ?? f.author.email ?? "Unknown"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3 w-3" />
                        {formatRelativeTime(new Date(f.createdAt))}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
      {pagination.pageCount > 1 ? (
        <motion.div variants={itemVariants} className="flex flex-col items-center gap-3">
          <p className="text-xs text-muted-foreground">
            Showing {pageRange.start}-{pageRange.end} of {pagination.total}
          </p>
          <Pagination>
            <PaginationContent className="flex-wrap">
              <PaginationItem>
                <PaginationPrevious
                  href={createPageHref(Math.max(1, pagination.page - 1))}
                  aria-disabled={pagination.page <= 1}
                  tabIndex={pagination.page <= 1 ? -1 : 0}
                  className={pagination.page <= 1 ? "pointer-events-none opacity-50" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    if (pagination.page > 1) {
                      handlePageChange(pagination.page - 1);
                    }
                  }}
                />
              </PaginationItem>
              {paginationItems.map((item, index) =>
                item === "ellipsis" ? (
                  <PaginationItem key={`feedback-ellipsis-${index}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationLink
                      href={createPageHref(item)}
                      isActive={item === pagination.page}
                      onClick={(event) => {
                        event.preventDefault();
                        handlePageChange(item);
                      }}
                    >
                      {item}
                    </PaginationLink>
                  </PaginationItem>
                )
              )}
              <PaginationItem>
                <PaginationNext
                  href={createPageHref(Math.min(pagination.pageCount, pagination.page + 1))}
                  aria-disabled={pagination.page >= pagination.pageCount}
                  tabIndex={pagination.page >= pagination.pageCount ? -1 : 0}
                  className={
                    pagination.page >= pagination.pageCount
                      ? "pointer-events-none opacity-50"
                      : undefined
                  }
                  onClick={(event) => {
                    event.preventDefault();
                    if (pagination.page < pagination.pageCount) {
                      handlePageChange(pagination.page + 1);
                    }
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </motion.div>
      ) : null}
    </motion.div>
  );
}
