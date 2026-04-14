import { notFound } from "next/navigation";

import {
  addAdminComment,
  addLabelToFeedback,
  clearDuplicate,
  createLabelForPlatform,
  deletePlatformLabel,
  mergeDuplicate,
  moveFeedbackToPlatform,
  removeLabelFromFeedback,
  updateFeedbackStatus,
  updatePlatformLabel,
} from "@/app/admin/feedback/actions";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getFeedbackComments, getFeedbackDetail } from "@/lib/feedback/queries";
import { getPlatformsList } from "@/lib/platforms/queries";
import { FeedbackDetail } from "./feedback-detail";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Feedback",
};

export default async function AdminFeedbackDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireAdmin();
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const feedback = await getFeedbackDetail(id, { includeDuplicateOf: true, includeScreenshots: true, includeAttachments: true });
  if (!feedback) notFound();

  const [comments, upvotes, platforms, feedbackLabels, availableLabels, reopenRequests] = await Promise.all([
    getFeedbackComments(feedback.id),
    prisma.vote.findMany({
      where: { feedbackId: feedback.id, value: 1 },
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, email: true } },
      },
    }),
    getPlatformsList({ id: true, name: true }),
    prisma.feedbackLabel.findMany({
      where: { feedbackId: feedback.id },
      select: { label: { select: { id: true, name: true, color: true } } },
    }),
    prisma.label.findMany({
      where: { platformId: feedback.platformId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true, description: true },
    }),
    prisma.reopenRequest.findMany({
      where: { feedbackId: feedback.id },
      orderBy: { createdAt: "desc" },
      include: {
        requester: { select: { name: true, email: true } },
        reviewedBy: { select: { name: true, email: true } },
      },
    }),
  ]);

  return (
    <FeedbackDetail
      feedback={feedback}
      comments={comments}
      upvotes={upvotes}
      platforms={platforms}
      error={error}
      sessionUserId={session.user.id}
      updateStatusAction={updateFeedbackStatus}
      mergeDuplicateAction={mergeDuplicate}
      clearDuplicateAction={clearDuplicate}
      moveFeedbackAction={moveFeedbackToPlatform}
      addCommentAction={addAdminComment}
      labels={feedbackLabels.map((fl) => fl.label)}
      availableLabels={availableLabels}
      addLabelAction={addLabelToFeedback}
      removeLabelAction={removeLabelFromFeedback}
      createLabelAction={createLabelForPlatform}
      updateLabelAction={updatePlatformLabel}
      deleteLabelAction={deletePlatformLabel}
      reopenRequests={reopenRequests}
    />
  );
}
