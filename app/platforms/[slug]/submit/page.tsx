"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Send } from "lucide-react";

import { createFeedback } from "@/app/platforms/[slug]/submit/actions";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { Button } from "@/components/ui/button";

export default function SubmitFeedbackPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const error = searchParams.get("error");

  const [isPending, startTransition] = React.useTransition();
  const screenshotsRef = React.useRef<File[]>([]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      {/* Back link */}
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Link
          href={`/platforms/${slug}`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to platform
        </Link>
      </motion.div>

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="space-y-2"
      >
        <h1 className="text-3xl font-bold tracking-tight">Submit feedback</h1>
        <p className="text-muted-foreground">
          Share your idea, report a bug, or suggest an improvement.
        </p>
      </motion.div>

      {/* Error message */}
      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          Please check the fields and try again.
        </motion.div>
      )}

      {/* Form */}
      <form
        action={(formData) => {
          screenshotsRef.current.forEach((file) => {
            formData.append("screenshots", file);
          });
          startTransition(() => {
            createFeedback(formData);
          });
        }}
        className="space-y-8"
      >
        <input type="hidden" name="platformSlug" value={slug} />
        <FeedbackForm
          platformSlug={slug}
          onScreenshotsChange={(files) => {
            screenshotsRef.current = files;
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-wrap gap-3"
        >
          <Button type="submit" variant="elegant" disabled={isPending} className="gap-2">
            {isPending ? (
              "Submitting..."
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit feedback
              </>
            )}
          </Button>
          <Button asChild type="button" variant="outline">
            <Link href={`/platforms/${slug}`}>Cancel</Link>
          </Button>
        </motion.div>
      </form>
    </motion.div>
  );
}
