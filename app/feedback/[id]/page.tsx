import { notFound, redirect } from "next/navigation";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getFeedbackComments, getFeedbackDetail } from "@/lib/feedback/queries";
import { isTerminalStatus, isWithinReopenWindow } from "@/lib/feedback/reopen";
import { getWatchState } from "@/lib/feedback/watchers";
import { FeedbackDetail } from "./feedback-detail";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Feedback",
};

export default async function FeedbackDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; from?: string }>;
}) {
  const { id } = await props.params;
  const { error, from } = await props.searchParams;

  const session = await getSession();

  if (session?.user?.role === "ADMIN") {
    const adminQuery = new URLSearchParams();
    if (typeof from === "string" && from.length > 0) adminQuery.set("from", from);
    if (typeof error === "string" && error.length > 0) adminQuery.set("error", error);
    const adminQueryString = adminQuery.toString();
    redirect(
      `/admin/feedback/${id}${adminQueryString ? `?${adminQueryString}` : ""}`,
    );
  }

  const feedback = await getFeedbackDetail(id, { includeScreenshots: true, includeAttachments: true });
  if (!feedback) notFound();

  const feedbackLabels = await prisma.feedbackLabel.findMany({
    where: { feedbackId: id },
    select: { label: { select: { name: true, color: true } } },
  });

  const canVote = !!session?.user;
  const [existingVote, watchState] = await Promise.all([
    session?.user
      ? prisma.vote.findUnique({
          where: {
            userId_feedbackId: {
              userId: session.user.id,
              feedbackId: feedback.id,
            },
          },
          select: { value: true },
        })
      : Promise.resolve(null),
    getWatchState(prisma, { feedbackId: feedback.id, userId: session?.user?.id }),
  ]);

  const comments = await getFeedbackComments(feedback.id);

  let canRequestReopen = false;
  if (session?.user && isTerminalStatus(feedback.status) && isWithinReopenWindow(feedback.resolvedAt, feedback.updatedAt)) {
    const isAuthor = feedback.authorId === session.user.id;
    const hasCommented = await prisma.comment.findFirst({
      where: { feedbackId: feedback.id, userId: session.user.id },
      select: { id: true },
    });
    canRequestReopen = isAuthor || !!hasCommented;
  }

  return (
    <FeedbackDetail
      feedback={feedback}
      comments={comments}
      canVote={canVote}
      existingVote={existingVote}
      session={session}
      error={error}
      watcherCount={watchState.watcherCount}
      isWatching={watchState.isWatching}
      labels={feedbackLabels.map((fl) => fl.label)}
      canRequestReopen={canRequestReopen}
    />
  );
}
