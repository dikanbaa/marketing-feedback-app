import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { FeedbackList } from "./feedback-list";

export const dynamic = "force-dynamic";

type AdminFeedbackListPageProps = {
  searchParams?: Promise<{
    platform?: string | string[];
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

  const platforms = await prisma.platform.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });

  const platformSlug =
    typeof platformParam === "string" &&
    platforms.some((platform) => platform.slug === platformParam)
      ? platformParam
      : null;

  const feedback = await prisma.feedback.findMany({
    where: platformSlug ? { platform: { slug: platformSlug } } : undefined,
    orderBy: [{ createdAt: "desc" }],
    take: 100,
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
    />
  );
}
