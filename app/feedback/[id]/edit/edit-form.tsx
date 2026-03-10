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
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  return (
    <form
      action={(formData) => {
        startTransition(async () => {
          setFieldErrors({});
          const result = await updateFeedback(formData);
          if (result && 'fieldErrors' in result) {
            setFieldErrors(result.fieldErrors);
          }
        });
      }}
      className="space-y-8"
    >
      {(error || Object.keys(fieldErrors).length > 0) && (
        <ErrorMessage>Please fix the highlighted fields below.</ErrorMessage>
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
        fieldErrors={fieldErrors}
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
