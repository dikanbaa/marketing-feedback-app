"use client";

import * as React from "react";
import Link from "next/link";

import { FeedbackForm } from "@/components/feedback/feedback-form";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import type { SuccessSubtype } from "@/lib/feedback/success-subtype";
import { updateFeedback } from "./actions";

type FeedbackEditData = {
  id: string;
  title: string;
  description: string;
  type: "BUG" | "FEATURE" | "IMPROVEMENT" | "SUCCESS" | "OTHER";
  successSubtype: SuccessSubtype | null;
  platform: { slug: string };
};

export function EditFeedbackForm({
  feedback,
  error,
}: {
  feedback: FeedbackEditData;
  error?: string;
}) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <form
      action={(formData) => {
        startTransition(() => {
          updateFeedback(formData);
        });
      }}
      className="space-y-8"
    >
      {error && (
        <ErrorMessage>Please check the fields and try again.</ErrorMessage>
      )}
      <input type="hidden" name="feedbackId" value={feedback.id} />
      <FeedbackForm
        platformSlug={feedback.platform.slug}
        initialTitle={feedback.title}
        initialDescription={feedback.description}
        initialType={feedback.type}
        initialSuccessSubtype={feedback.successSubtype}
        showAiTools={false}
        showScreenshots={false}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save changes"}
        </Button>
        <Button asChild type="button" variant="outline">
          <Link href={`/feedback/${feedback.id}`}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
