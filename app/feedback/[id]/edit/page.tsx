import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { requireSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { EditFeedbackForm } from "./edit-form";

export const dynamic = "force-dynamic";

export default async function EditFeedbackPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const session = await requireSession();

  const feedback = await prisma.feedback.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      type: true,
      successSubtype: true,
      authorId: true,
      platform: { select: { slug: true, name: true } },
    },
  });

  if (!feedback) notFound();
  if (feedback.authorId !== session.user.id) redirect(`/feedback/${feedback.id}`);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link
          href={`/feedback/${feedback.id}`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to feedback
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Edit feedback</h1>
        <p className="text-muted-foreground">
          Update your feedback for {feedback.platform.name}.
        </p>
      </div>
      <EditFeedbackForm feedback={feedback} error={error} />
    </div>
  );
}
