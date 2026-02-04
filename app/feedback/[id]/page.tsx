import { notFound } from "next/navigation";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getWatchState } from "@/lib/feedback/watchers";
import { FeedbackDetail } from "./feedback-detail";

export const dynamic = "force-dynamic";

export default async function FeedbackDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const session = await getSession();

  const feedback = await prisma.feedback.findUnique({
    where: { id },
    include: {
      platform: { select: { name: true, slug: true } },
      author: { select: { name: true, email: true } },
      screenshots: { select: { id: true, filename: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!feedback) notFound();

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

  const comments = await prisma.comment.findMany({
    where: { feedbackId: feedback.id },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { name: true, email: true } },
      screenshots: { select: { id: true, filename: true }, orderBy: { createdAt: "asc" } },
    },
  });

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
    />
  );
}
