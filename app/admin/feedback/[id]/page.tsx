import { notFound } from "next/navigation";

import {
  clearDuplicate,
  mergeDuplicate,
  updateFeedbackStatus,
} from "@/app/admin/feedback/actions";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { FeedbackDetail } from "./feedback-detail";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const feedback = await prisma.feedback.findUnique({
    where: { id },
    include: {
      platform: { select: { name: true, slug: true } },
      author: { select: { name: true, email: true } },
      duplicateOf: { select: { id: true, title: true } },
    },
  });
  if (!feedback) notFound();

  return (
    <FeedbackDetail
      feedback={feedback}
      error={error}
      updateStatusAction={updateFeedbackStatus}
      mergeDuplicateAction={mergeDuplicate}
      clearDuplicateAction={clearDuplicate}
    />
  );
}
