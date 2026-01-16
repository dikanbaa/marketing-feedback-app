import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { FeedbackList } from "./feedback-list";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackListPage() {
  await requireAdmin();

  const feedback = await prisma.feedback.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 100,
    include: {
      platform: { select: { name: true, slug: true } },
      author: { select: { name: true, email: true } },
      duplicateOf: { select: { id: true } },
    },
  });

  return <FeedbackList feedback={feedback} />;
}
