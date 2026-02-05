import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getPlatformsList } from "@/lib/platforms/queries";
import { FeedbackList } from "./feedback-list";

export const dynamic = "force-dynamic";

type AdminFeedbackListPageProps = {
  searchParams?: Promise<{
    platform?: string | string[];
    page?: string | string[];
  }>;
};

export default async function AdminFeedbackListPage({
  searchParams,
}: AdminFeedbackListPageProps) {
  await requireAdmin();

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const platformParam = Array.isArray(resolvedSearchParams?.platform)
    ? resolvedSearchParams?.platform[0]
    : resolvedSearchParams?.platform;
  const pageParam = Array.isArray(resolvedSearchParams?.page)
    ? resolvedSearchParams?.page[0]
    : resolvedSearchParams?.page;

  const platforms = await getPlatformsList({ id: true, name: true, slug: true });

  const platformSlug =
    typeof platformParam === "string" &&
    platforms.some((platform) => platform.slug === platformParam)
      ? platformParam
      : null;

  const pageSize = 20;
  const requestedPage = Number.isFinite(Number(pageParam))
    ? Math.max(1, Number(pageParam))
    : 1;
  const whereClause = platformSlug ? { platform: { slug: platformSlug } } : undefined;
  const statusCounts = await prisma.feedback.groupBy({
    by: ["status"],
    where: whereClause,
    _count: { status: true },
  });
  const totalCount = statusCounts.reduce((sum, entry) => sum + entry._count.status, 0);
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const newCount =
    statusCounts.find((entry) => entry.status === "NEW")?._count.status ?? 0;
  const inProgressCount = statusCounts
    .filter((entry) => entry.status === "IN_PROGRESS" || entry.status === "UNDER_REVIEW")
    .reduce((sum, entry) => sum + entry._count.status, 0);

  const feedback = await prisma.feedback.findMany({
    where: whereClause,
    orderBy: [{ createdAt: "desc" }],
    take: pageSize,
    skip: (page - 1) * pageSize,
    include: {
      platform: { select: { name: true, slug: true } },
      author: { select: { name: true, email: true } },
      duplicateOf: { select: { id: true } },
    },
  });

  return (
    <FeedbackList
      feedback={feedback}
      platforms={platforms}
      selectedPlatformSlug={platformSlug}
      stats={{ total: totalCount, newCount, inProgressCount }}
      pagination={{ page, pageCount, pageSize, total: totalCount }}
    />
  );
}
