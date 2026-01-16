import Link from "next/link";
import { notFound } from "next/navigation";

import { clearDuplicate, mergeDuplicate, updateFeedbackStatus } from "@/app/admin/feedback/actions";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
    <div className="space-y-6">
      <div className="space-y-1">
        <Link href="/admin/feedback" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
          Back to feedback
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{feedback.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <span>{feedback.platform.name}</span>
          <span className="text-zinc-400">•</span>
          <StatusBadge status={feedback.status} />
          <TypeBadge type={feedback.type} />
          <span className="text-zinc-400">•</span>
          <span>{feedback.voteScore} votes</span>
          <span className="text-zinc-400">•</span>
          <span>{feedback.author.name ?? feedback.author.email ?? "Unknown"}</span>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {error === "self_merge"
            ? "You can’t merge an item into itself."
            : "Something went wrong. Please try again."}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            action={async (formData) => {
              "use server";
              await updateFeedbackStatus({
                feedbackId: feedback.id,
                status: String(formData.get("status") ?? ""),
              });
            }}
            className="flex flex-wrap items-end gap-2"
          >
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <select
                name="status"
                defaultValue={feedback.status}
                className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
              >
                <option value="NEW">New</option>
                <option value="UNDER_REVIEW">Under review</option>
                <option value="PLANNED">Planned</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="DECLINED">Declined</option>
              </select>
            </div>
            <Button type="submit">Update status</Button>
            <Button asChild type="button" variant="secondary">
              <Link href={`/feedback/${feedback.id}`}>View public page</Link>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Duplicates</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {feedback.duplicateOf ? (
            <div className="space-y-2 text-sm">
              <div>
                Marked as duplicate of{" "}
                <Link className="underline" href={`/admin/feedback/${feedback.duplicateOf.id}`}>
                  {feedback.duplicateOf.title}
                </Link>
              </div>
              <form
                action={async () => {
                  "use server";
                  await clearDuplicate({ feedbackId: feedback.id });
                }}
              >
                <Button type="submit" variant="secondary">
                  Clear duplicate link
                </Button>
              </form>
            </div>
          ) : (
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Not currently marked as a duplicate.
            </div>
          )}

          <form
            action={async (formData) => {
              "use server";
              await mergeDuplicate({
                sourceFeedbackId: feedback.id,
                targetFeedbackId: String(formData.get("targetFeedbackId") ?? ""),
              });
            }}
            className="space-y-2"
          >
            <label className="text-sm font-medium">Merge into (target feedback ID)</label>
            <div className="flex flex-wrap gap-2">
              <Input name="targetFeedbackId" placeholder="cuid..." />
              <Button type="submit" variant="destructive">
                Merge duplicates
              </Button>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              This transfers votes from the source to the target when possible and marks the source as a duplicate.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

