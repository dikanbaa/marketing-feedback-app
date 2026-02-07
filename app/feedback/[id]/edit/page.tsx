import { notFound, redirect } from "next/navigation";

import { requireSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { BackLink } from "@/components/ui/back-link";
import { PageHeader } from "@/components/ui/page-header";
import { EditFeedbackForm } from "./edit-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Edit Feedback",
};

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
        <BackLink href={`/feedback/${feedback.id}`}>Back to feedback</BackLink>
        <PageHeader
          title="Edit feedback"
          description={`Update your feedback for ${feedback.platform.name}.`}
        />
      </div>
      <EditFeedbackForm feedback={feedback} error={error} />
    </div>
  );
}
