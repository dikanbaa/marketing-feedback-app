import Link from "next/link";
import { MessageSquare } from "lucide-react";
import type { FeedbackStatus, Prisma } from "@prisma/client";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { FeedbackList } from "@/app/platforms/[slug]/feedback-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Feedback",
};

const PAGE_SIZE = 20;
const CLOSED_FEEDBACK_STATUSES: FeedbackStatus[] = [
  "COMPLETED",
  "FIXED",
  "SHIPPED",
  "DECLINED",
  "NOT_A_BUG",
];

type FeedbackView = "all" | "open" | "closed";
type FeedbackSort = "recent" | "new" | "top";

function buildPaginationItems(page: number, pageCount: number) {
  if (pageCount <= 1) return [];
  const pages = [
    1,
    pageCount,
    page - 1,
    page,
    page + 1,
  ].filter((p) => p >= 1 && p <= pageCount);
  const uniquePages = Array.from(new Set(pages)).sort((a, b) => a - b);
  const items: Array<number | "ellipsis"> = [];
  for (const next of uniquePages) {
    const last = items[items.length - 1];
    if (typeof last === "number" && next - last > 1) {
      items.push("ellipsis");
    }
    items.push(next);
  }
  return items;
}

export default async function MyFeedbackPage(props: {
  searchParams?: Promise<{
    view?: string | string[];
    sort?: string | string[];
    page?: string | string[];
  }>;
}) {
  const session = await getSession();
  const resolvedSearchParams = props.searchParams ? await props.searchParams : undefined;
  const viewParam = Array.isArray(resolvedSearchParams?.view)
    ? resolvedSearchParams?.view[0]
    : resolvedSearchParams?.view;
  const sortParam = Array.isArray(resolvedSearchParams?.sort)
    ? resolvedSearchParams?.sort[0]
    : resolvedSearchParams?.sort;
  const pageParam = Array.isArray(resolvedSearchParams?.page)
    ? resolvedSearchParams?.page[0]
    : resolvedSearchParams?.page;
  const view: FeedbackView =
    viewParam === "open" ? "open" : viewParam === "closed" ? "closed" : "all";
  const sort: FeedbackSort =
    sortParam === "new" ? "new" : sortParam === "top" ? "top" : "recent";
  const requestedPage = Number.isFinite(Number(pageParam))
    ? Math.max(1, Number(pageParam))
    : 1;

  const buildHref = ({
    view: nextView = view,
    sort: nextSort = sort,
    page: nextPage,
  }: {
    view?: FeedbackView;
    sort?: FeedbackSort;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    if (nextView !== "all") params.set("view", nextView);
    if (nextSort !== "recent") params.set("sort", nextSort);
    if (nextPage && nextPage > 1) params.set("page", String(nextPage));
    const query = params.toString();
    return query ? `/feedback?${query}` : "/feedback";
  };

  if (!session?.user?.id) {
    return (
      <div className="space-y-8">
        <PageHeader
          title="My Feedback"
          description="Track everything you have submitted across platforms."
        />
        <EmptyState
          icon={MessageSquare}
          title="Sign in to see your submissions"
          description="We will show the feedback you have created once you are signed in."
          actions={
            <>
              <Button asChild variant="elegant">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/platforms">Browse platforms</Link>
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const baseWhere: Prisma.FeedbackWhereInput = {
    authorId: session.user.id,
  };
  const openWhere: Prisma.FeedbackWhereInput = {
    ...baseWhere,
    status: { notIn: CLOSED_FEEDBACK_STATUSES },
  };
  const closedWhere: Prisma.FeedbackWhereInput = {
    ...baseWhere,
    status: { in: CLOSED_FEEDBACK_STATUSES },
  };
  const feedbackWhere: Prisma.FeedbackWhereInput =
    view === "open" ? openWhere : view === "closed" ? closedWhere : baseWhere;

  const [totalCount, openCount, closedCount] = await Promise.all([
    prisma.feedback.count({ where: baseWhere }),
    prisma.feedback.count({ where: openWhere }),
    prisma.feedback.count({ where: closedWhere }),
  ]);

  const totalForView = view === "open" ? openCount : view === "closed" ? closedCount : totalCount;
  const pageCount = Math.max(1, Math.ceil(totalForView / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const orderBy: Prisma.FeedbackOrderByWithRelationInput[] =
    sort === "new"
      ? [{ createdAt: "desc" }]
      : sort === "top"
        ? [{ voteScore: "desc" }, { createdAt: "desc" }]
        : [{ updatedAt: "desc" }, { createdAt: "desc" }];

  const items = await prisma.feedback.findMany({
    where: feedbackWhere,
    orderBy,
    take: PAGE_SIZE,
    skip: (page - 1) * PAGE_SIZE,
    include: {
      author: { select: { name: true, email: true } },
      platform: { select: { name: true, slug: true } },
      _count: { select: { comments: true } },
      feedbackLabels: { select: { label: { select: { name: true, color: true } } } },
    },
  });

  const userVotes = items.length
    ? await prisma.vote.findMany({
        where: {
          userId: session.user.id,
          feedbackId: { in: items.map((item) => item.id) },
        },
        select: { feedbackId: true, value: true },
      })
    : [];
  const userVoteMap = new Map<string, 1 | null>(
    userVotes.map((vote) => [vote.feedbackId, vote.value === 1 ? 1 : null])
  );
  const mappedItems = items.map((item) => ({
    ...item,
    userVote: userVoteMap.get(item.id) ?? null,
    commentCount: item._count.comments,
    authorName: item.author.name ?? item.author.email ?? "Unknown",
    successSubtype: item.successSubtype ?? null,
    platform: item.platform,
    labels: item.feedbackLabels.map((fl) => fl.label),
  }));

  const paginationItems = buildPaginationItems(page, pageCount);
  const pageRangeStart = totalForView === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const pageRangeEnd = Math.min(totalForView, page * PAGE_SIZE);
  const hasOpen = openCount > 0;
  const hasClosed = closedCount > 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="My Feedback"
        description="Track everything you have submitted across platforms."
        actions={
          <Button asChild variant="elegant">
            <Link href="/platforms">Submit feedback</Link>
          </Button>
        }
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-1">
              <Button
                asChild
                size="sm"
                variant={view === "all" ? "secondary" : "ghost"}
                className="gap-2"
              >
                <Link href={buildHref({ view: "all", page: 1 })}>
                  All
                  <Badge variant="secondary" className="h-5 px-2 text-[11px]">
                    {totalCount}
                  </Badge>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant={view === "open" ? "secondary" : "ghost"}
                className="gap-2"
              >
                <Link href={buildHref({ view: "open", page: 1 })}>
                  Open
                  <Badge variant="secondary" className="h-5 px-2 text-[11px]">
                    {openCount}
                  </Badge>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant={view === "closed" ? "secondary" : "ghost"}
                className="gap-2"
              >
                <Link href={buildHref({ view: "closed", page: 1 })}>
                  Closed
                  <Badge variant="secondary" className="h-5 px-2 text-[11px]">
                    {closedCount}
                  </Badge>
                </Link>
              </Button>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-1">
            <Button
              asChild
              size="sm"
              variant={sort === "recent" ? "secondary" : "ghost"}
            >
              <Link href={buildHref({ sort: "recent", page: 1 })}>Recent</Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant={sort === "new" ? "secondary" : "ghost"}
            >
              <Link href={buildHref({ sort: "new", page: 1 })}>Newest</Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant={sort === "top" ? "secondary" : "ghost"}
            >
              <Link href={buildHref({ sort: "top", page: 1 })}>Top</Link>
            </Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Open includes new, under review, planned, and in progress. Closed includes shipped,
          fixed, completed, declined, and expected behavior.
        </p>
      </div>

      {mappedItems.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={
            view === "open"
              ? "No open feedback yet"
              : view === "closed"
                ? "No closed feedback yet"
                : "No feedback submitted yet"
          }
          description={
            view === "open"
              ? "When your items are active or in progress, they will show up here."
              : view === "closed"
                ? "Closed items show once they are shipped, fixed, completed, declined, or expected behavior."
                : "Submit your first idea or issue to get started."
          }
          actions={
            <>
              <Button asChild variant="elegant">
                <Link href="/platforms">Browse platforms</Link>
              </Button>
              {view !== "all" && totalCount > 0 ? (
                <Button asChild variant="secondary">
                  <Link href={buildHref({ view: "all", page: 1 })}>View all</Link>
                </Button>
              ) : null}
              {view === "open" && hasClosed ? (
                <Button asChild variant="secondary">
                  <Link href={buildHref({ view: "closed", page: 1 })}>View closed</Link>
                </Button>
              ) : null}
              {view === "closed" && hasOpen ? (
                <Button asChild variant="secondary">
                  <Link href={buildHref({ view: "open", page: 1 })}>View open</Link>
                </Button>
              ) : null}
            </>
          }
        />
      ) : (
        <div className="space-y-4">
          <FeedbackList
            items={mappedItems}
            canVote
            currentUserId={session.user.id}
            includeReturnTo
          />
          {pageCount > 1 ? (
            <div className="mt-6 flex flex-col items-center gap-3">
              <p className="text-xs text-muted-foreground">
                Showing {pageRangeStart}-{pageRangeEnd} of {totalForView}
              </p>
              <Pagination>
                <PaginationContent className="flex-wrap">
                  <PaginationItem>
                    <PaginationPrevious
                      href={buildHref({ page: Math.max(1, page - 1) })}
                      aria-disabled={page <= 1}
                      tabIndex={page <= 1 ? -1 : 0}
                      className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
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
                          href={buildHref({ page: item })}
                          isActive={item === page}
                        >
                          {item}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  )}
                  <PaginationItem>
                    <PaginationNext
                      href={buildHref({ page: Math.min(pageCount, page + 1) })}
                      aria-disabled={page >= pageCount}
                      tabIndex={page >= pageCount ? -1 : 0}
                      className={
                        page >= pageCount ? "pointer-events-none opacity-50" : undefined
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
