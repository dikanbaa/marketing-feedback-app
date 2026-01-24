import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { FeedbackList } from "./feedback-list";

export const dynamic = "force-dynamic";

export default async function PlatformPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;

  const session = await getSession();

  const platform = await prisma.platform.findUnique({
    where: { slug },
  });
  if (!platform) notFound();

  const items = await prisma.feedback.findMany({
    where: { platformId: platform.id },
    orderBy: [{ voteScore: "desc" }, { createdAt: "desc" }],
    take: 20,
    include: {
      author: { select: { name: true, email: true } },
      _count: { select: { comments: true } },
    },
  });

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

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">
              {platform.name}
            </h1>
            {platform.color && (
              <span
                className="h-3 w-3 rounded-full ring-2 ring-background"
                style={{ backgroundColor: platform.color }}
              />
            )}
          </div>
          <p className="text-muted-foreground">
            {platform.description ?? "Feedback and ideas"}
          </p>
        </div>
        <Button asChild size="lg" variant="elegant" className="group gap-2">
          <Link href={`/platforms/${platform.slug}/submit`}>
            <Plus className="h-4 w-4" />
            Submit feedback
          </Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border bg-card p-12 text-center">
          <div className="mx-auto max-w-sm space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Plus className="h-6 w-6 text-primary" />
            </div>
            <p className="text-muted-foreground">
              No feedback yet. Be the first to submit an idea.
            </p>
            <Button asChild variant="elegant">
              <Link href={`/platforms/${platform.slug}/submit`}>
                Submit feedback
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <FeedbackList
          items={items.map((item) => ({
            ...item,
            userVote: userVoteMap.get(item.id) === 1 ? 1 : null,
            commentCount: item._count.comments,
            authorName: item.author.name ?? item.author.email ?? "Unknown",
          }))}
          canVote={!!session?.user}
        />
      )}
    </div>
  );
}
