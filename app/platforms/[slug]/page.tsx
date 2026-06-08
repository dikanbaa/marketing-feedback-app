import { Prisma, FeedbackStatus } from "@prisma/client";
import { notFound } from "next/navigation";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { fetchGithubReleases } from "@/lib/github";
import { getPlatformBySlug } from "@/lib/platforms/queries";
import { PlatformView } from "./platform-view";
import type { FeedbackSort, PlatformTabValue } from "./platform-tabs";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Platform",
};

const COMPLETED_FEEDBACK_STATUSES: FeedbackStatus[] = [
  "COMPLETED",
  "FIXED",
  "SHIPPED",
];
const CLOSED_FEEDBACK_STATUSES: FeedbackStatus[] = ["DECLINED", "NOT_A_BUG"];

const VALID_FEEDBACK_STATUSES = new Set<FeedbackStatus>([
  "NEW",
  "UNDER_REVIEW",
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "DECLINED",
  "FIXED",
  "SHIPPED",
  "NOT_A_BUG",
]);

export default async function PlatformPage(props: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{
    tab?: string | string[];
    page?: string | string[];
    view?: string | string[];
    sort?: string | string[];
    q?: string | string[];
    label?: string | string[];
    status?: string | string[];
    authors?: string | string[];
  }>;
}) {
  const { slug } = await props.params;
  const resolvedSearchParams = props.searchParams ? await props.searchParams : undefined;
  const tabParam = Array.isArray(resolvedSearchParams?.tab)
    ? resolvedSearchParams?.tab[0]
    : resolvedSearchParams?.tab;
  const pageParam = Array.isArray(resolvedSearchParams?.page)
    ? resolvedSearchParams?.page[0]
    : resolvedSearchParams?.page;
  const viewParam = Array.isArray(resolvedSearchParams?.view)
    ? resolvedSearchParams?.view[0]
    : resolvedSearchParams?.view;
  const sortParam = Array.isArray(resolvedSearchParams?.sort)
    ? resolvedSearchParams?.sort[0]
    : resolvedSearchParams?.sort;
  const qParam = Array.isArray(resolvedSearchParams?.q)
    ? resolvedSearchParams?.q[0]
    : resolvedSearchParams?.q;
  const searchQuery = typeof qParam === "string" ? qParam.trim() : "";
  const labelParam = Array.isArray(resolvedSearchParams?.label)
    ? resolvedSearchParams?.label[0]
    : resolvedSearchParams?.label;
  const activeLabelFilter = typeof labelParam === "string" ? labelParam.trim() : "";
  const statusParam = Array.isArray(resolvedSearchParams?.status)
    ? resolvedSearchParams?.status[0]
    : resolvedSearchParams?.status;
  const activeStatusFilter: FeedbackStatus | undefined =
    typeof statusParam === "string" && VALID_FEEDBACK_STATUSES.has(statusParam as FeedbackStatus)
      ? (statusParam as FeedbackStatus)
      : undefined;
  const authorsParam = Array.isArray(resolvedSearchParams?.authors)
    ? resolvedSearchParams?.authors.join(",")
    : resolvedSearchParams?.authors;
  const requestedAuthorIds =
    typeof authorsParam === "string"
      ? Array.from(
          new Set(
            authorsParam
              .split(",")
              .map((id) => id.trim())
              .filter(Boolean)
          )
        )
      : [];
  const activeTab: PlatformTabValue =
    tabParam === "feedback" ||
    tabParam === "success" ||
    tabParam === "faqs" ||
    tabParam === "release-notes"
      ? tabParam
      : "feedback";
  const requestedPage = Number.isFinite(Number(pageParam))
    ? Math.max(1, Number(pageParam))
    : 1;
  const feedbackView =
    viewParam === "closed"
      ? "closed"
      : viewParam === "completed" || viewParam === "done"
        ? "completed"
        : "active";
  const feedbackSort: FeedbackSort =
    sortParam === "new" ? "new" : sortParam === "hot" ? "hot" : "top";

  const session = await getSession();
  const isAdmin = session?.user.role === "ADMIN";

  const platform = await getPlatformBySlug(slug, {
    id: true,
    slug: true,
    name: true,
    description: true,
    color: true,
    userGuideUrl: true,
    serviceStatus: true,
    serviceStatusTitle: true,
    serviceStatusMessage: true,
  });
  if (!platform) notFound();

  const pageSize = 20;

  const shouldLoadFaqs = activeTab === "faqs";
  const shouldLoadReleaseNotes = activeTab === "release-notes";

  const searchCondition: Prisma.FeedbackWhereInput = searchQuery
    ? {
        OR: [
          { title: { contains: searchQuery, mode: "insensitive" } },
          { description: { contains: searchQuery, mode: "insensitive" } },
        ],
      }
    : {};

  const labelCondition: Prisma.FeedbackWhereInput = activeLabelFilter
    ? { feedbackLabels: { some: { label: { name: activeLabelFilter } } } }
    : {};

  // Author filter is admin-only; ignore the param entirely for everyone else.
  const activeAuthorIds = isAdmin ? requestedAuthorIds : [];
  const authorCondition: Prisma.FeedbackWhereInput =
    activeAuthorIds.length > 0 ? { authorId: { in: activeAuthorIds } } : {};

  const standardBaseWhere: Prisma.FeedbackWhereInput = {
    platformId: platform.id,
    type: { not: "SUCCESS" },
    ...searchCondition,
    ...labelCondition,
    ...authorCondition,
  };
  const activeFeedbackWhere: Prisma.FeedbackWhereInput = {
    ...standardBaseWhere,
    status: { notIn: [...COMPLETED_FEEDBACK_STATUSES, ...CLOSED_FEEDBACK_STATUSES] },
  };
  const completedFeedbackWhere: Prisma.FeedbackWhereInput = {
    ...standardBaseWhere,
    status: { in: COMPLETED_FEEDBACK_STATUSES },
  };
  const closedFeedbackWhere: Prisma.FeedbackWhereInput = {
    ...standardBaseWhere,
    status: { in: CLOSED_FEEDBACK_STATUSES },
  };

  const [activeCount, completedCount, closedCount, successCount, faqs, platformRepos, platformLabels] =
    await Promise.all([
    prisma.feedback.count({ where: activeFeedbackWhere }),
      prisma.feedback.count({ where: completedFeedbackWhere }),
      prisma.feedback.count({ where: closedFeedbackWhere }),
      prisma.feedback.count({
        where: { platformId: platform.id, type: "SUCCESS", ...searchCondition },
      }),
      shouldLoadFaqs
        ? prisma.platformFaq.findMany({
            where: { platformId: platform.id },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: { id: true, question: true, answer: true },
          })
        : Promise.resolve([] as Array<{ id: string; question: string; answer: string }>),
      shouldLoadReleaseNotes
        ? prisma.platformGithubRepo.findMany({
            where: { platformId: platform.id },
            select: { owner: true, repo: true },
          })
        : Promise.resolve([] as Array<{ owner: string; repo: string }>),
      prisma.label.findMany({
        where: { platformId: platform.id },
        orderBy: { name: "asc" },
        select: { name: true, color: true },
      }),
    ]);

  const hasPublishedRoadmap = await prisma.roadmapRelease.count({
    where: { platformId: platform.id, status: "PUBLISHED" },
  }) > 0;

  // People who have authored feedback on this platform, for the admin-only
  // author filter. Limited to named users so the dropdown shows names only.
  const authorOptions = isAdmin
    ? (
        await prisma.user.findMany({
          where: {
            name: { not: null },
            feedback: { some: { platformId: platform.id, type: { not: "SUCCESS" } } },
          },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      ).map((user) => ({ id: user.id, name: user.name as string }))
    : [];

  const statusFilteredWhere: Prisma.FeedbackWhereInput | null =
    activeStatusFilter && activeTab !== "success"
      ? { ...standardBaseWhere, status: activeStatusFilter }
      : null;
  const statusFilteredCount = statusFilteredWhere
    ? await prisma.feedback.count({ where: statusFilteredWhere })
    : -1;

  const feedbackTotal =
    statusFilteredCount >= 0
      ? statusFilteredCount
      : feedbackView === "completed"
        ? completedCount
        : feedbackView === "closed"
          ? closedCount
          : activeCount;
  const activeTotal = activeTab === "success" ? successCount : feedbackTotal;
  const pageCount = Math.max(1, Math.ceil(activeTotal / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const feedbackWhere: Prisma.FeedbackWhereInput =
    activeTab === "success"
      ? { platformId: platform.id, type: "SUCCESS", ...searchCondition }
      : statusFilteredWhere
        ? statusFilteredWhere
        : feedbackView === "completed"
          ? completedFeedbackWhere
          : feedbackView === "closed"
            ? closedFeedbackWhere
            : activeFeedbackWhere;

  const orderBy: Prisma.FeedbackOrderByWithRelationInput[] =
    feedbackSort === "new"
      ? [{ createdAt: "desc" }]
      : feedbackSort === "hot"
        ? [{ updatedAt: "desc" }, { voteScore: "desc" }]
        : [{ voteScore: "desc" }, { createdAt: "desc" }];
  const items = await prisma.feedback.findMany({
    where: feedbackWhere,
    orderBy,
    take: pageSize,
    skip: (page - 1) * pageSize,
    include: {
      author: { select: { name: true, email: true } },
      _count: { select: { comments: true } },
      feedbackLabels: { select: { label: { select: { name: true, color: true } } } },
    },
  });

  const releaseNotesResults = shouldLoadReleaseNotes
    ? await Promise.all(
        platformRepos.map(async (repo) => {
          const result = await fetchGithubReleases({
            owner: repo.owner,
            repo: repo.repo,
          });
          return { repo: `${repo.owner}/${repo.repo}`, ...result };
        })
      )
    : [];
  const releaseNotes = shouldLoadReleaseNotes
    ? releaseNotesResults
        .flatMap((result) =>
          result.releases.map((release) => ({
            ...release,
            repo: result.repo,
          }))
        )
        .sort((a, b) => {
          const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
          const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;
          return bTime - aTime;
        })
    : [];
  const releaseNoteErrors = shouldLoadReleaseNotes
    ? releaseNotesResults
        .filter((result) => result.error)
        .map((result) => ({
          repo: result.repo,
          message: result.error ?? "GitHub API error",
          status: result.status,
        }))
    : [];

  const releaseReadIds =
    shouldLoadReleaseNotes && session?.user && releaseNotes.length > 0
      ? (
          await prisma.releaseRead.findMany({
            where: {
              userId: session.user.id,
              releaseId: { in: releaseNotes.map((note) => String(note.id)) },
            },
            select: { releaseId: true },
          })
        ).map((read) => read.releaseId)
      : [];

  const userVotes = session?.user
    ? await prisma.vote.findMany({
        where: {
          userId: session.user.id,
          feedbackId: { in: items.map((i) => i.id) },
        },
        select: { feedbackId: true, value: true },
      })
    : [];

  const userVoteMap = new Map(userVotes.map((v) => [v.feedbackId, v.value]));
  const mappedItems = items.map((item) => {
    const userVote: 1 | null = userVoteMap.get(item.id) === 1 ? 1 : null;
    return {
      ...item,
      userVote,
      commentCount: item._count.comments,
      authorName: item.author.name ?? item.author.email ?? "Unknown",
      successSubtype: item.successSubtype ?? null,
      labels: item.feedbackLabels.map((fl) => fl.label),
    };
  });
  const standardItems = activeTab === "success" ? [] : mappedItems;
  const successItems = activeTab === "success" ? mappedItems : [];
  const standardPagination = {
    page: activeTab === "success" ? 1 : page,
    pageCount: Math.max(1, Math.ceil(feedbackTotal / pageSize)),
    pageSize,
    total: feedbackTotal,
  };
  const successPagination = {
    page: activeTab === "success" ? page : 1,
    pageCount: Math.max(1, Math.ceil(successCount / pageSize)),
    pageSize,
    total: successCount,
  };

  return (
    <PlatformView
      platform={platform}
      userGuideHref={platform.userGuideUrl ? `/${platform.slug}/user-guide` : undefined}
      standardFeedbackItems={standardItems}
      successFeedbackItems={successItems}
      standardPagination={standardPagination}
      successPagination={successPagination}
      feedbackView={feedbackView}
      feedbackSort={feedbackSort}
      feedbackCounts={{
        active: activeCount,
        completed: completedCount,
        closed: closedCount,
      }}
      canVote={!!session?.user}
      isAdmin={isAdmin}
      currentUserId={session?.user?.id ?? null}
      faqs={faqs}
      releaseNotes={releaseNotes}
      releaseNoteRepos={platformRepos.map((repo) => `${repo.owner}/${repo.repo}`)}
      releaseNoteErrors={releaseNoteErrors}
      releaseReadIds={releaseReadIds}
      canMarkReleaseRead={!!session?.user}
      searchQuery={searchQuery}
      activeTab={activeTab}
      manageFaqsHref={
        session?.user.role === "ADMIN"
          ? `/admin/platforms/${platform.id}/faqs`
          : undefined
      }
      platformLabels={platformLabels}
      activeLabel={activeLabelFilter}
      activeStatus={activeStatusFilter}
      authorOptions={authorOptions}
      activeAuthorIds={activeAuthorIds}
      hasPublishedRoadmap={hasPublishedRoadmap}
    />
  );
}
