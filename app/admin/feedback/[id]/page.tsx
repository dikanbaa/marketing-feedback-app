import { notFound } from "next/navigation";

import {
  addAdminComment,
  clearDuplicate,
  mergeDuplicate,
  updateFeedbackStatus,
} from "@/app/admin/feedback/actions";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getFeedbackComments, getFeedbackDetail } from "@/lib/feedback/queries";
import { FeedbackDetail } from "./feedback-detail";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Feedback",
};

export default async function AdminFeedbackDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const feedback = await getFeedbackDetail(id, { includeDuplicateOf: true });
  if (!feedback) notFound();

  const comments = await getFeedbackComments(feedback.id);

  const upvotes = await prisma.vote.findMany({
    where: { feedbackId: feedback.id, value: 1 },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
    },
  });

  return (
    <FeedbackDetail
      feedback={feedback}
      comments={comments}
      upvotes={upvotes}
      error={error}
      updateStatusAction={updateFeedbackStatus}
      mergeDuplicateAction={mergeDuplicate}
      clearDuplicateAction={clearDuplicate}
      addCommentAction={addAdminComment}
    />
  );
}
