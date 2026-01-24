"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Loader2, Send } from "lucide-react";

import { createFeedback } from "@/app/platforms/[slug]/submit/actions";
import type { FeedbackFormCheckState, FeedbackFormHandle } from "@/components/feedback/feedback-form";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { Button } from "@/components/ui/button";

export default function SubmitFeedbackPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const error = searchParams.get("error");

  const [isPending, startTransition] = React.useTransition();
  const screenshotsRef = React.useRef<File[]>([]);
  const formRef = React.useRef<HTMLFormElement>(null);
  const feedbackFormRef = React.useRef<FeedbackFormHandle>(null);
  const [showValidation, setShowValidation] = React.useState(false);
  const [checkState, setCheckState] = React.useState<FeedbackFormCheckState>({
    maxTitleLength: 120,
    maxDescriptionLength: 6000,
    titleLength: 0,
    descriptionLength: 0,
    canAnalyze: false,
    isAnalyzing: false,
    isChecked: false,
    hasCheckError: false,
    duplicatesCount: 0,
    questionsCount: 0,
  });

  const isCheckStep = !checkState.isChecked;
  const submitLabel = checkState.duplicatesCount > 0 ? "Submit anyway" : "Submit feedback";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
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

      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          Please check the fields and try again.
        </motion.div>
      )}

      <form
        ref={formRef}
        onSubmit={(e) => {
          const gate = feedbackFormRef.current?.getCheckState();
          if (!gate || gate.isChecked) return;
          e.preventDefault();
          setShowValidation(true);
          if (!gate.canAnalyze) return;
          feedbackFormRef.current
            ?.runAnalysis()
            .then(() => {
              const next = feedbackFormRef.current?.getCheckState();
              if (!next) return;
              if (next.isChecked && !next.hasCheckError && next.duplicatesCount === 0 && next.questionsCount === 0) {
                formRef.current?.requestSubmit();
              }
            })
            .catch(() => {});
        }}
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
          ref={feedbackFormRef}
          platformSlug={slug}
          onScreenshotsChange={(files) => {
            screenshotsRef.current = files;
          }}
          onCheckStateChange={setCheckState}
          showValidation={showValidation}
        />

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-wrap gap-3"
        >
          {isCheckStep ? (
            <div className="space-y-1">
              <Button
                type="button"
                variant="elegant"
                disabled={isPending || checkState.isAnalyzing}
                className="gap-2"
                onClick={async () => {
                  if (!feedbackFormRef.current || !formRef.current) return;
                  setShowValidation(true);
                  if (!checkState.canAnalyze) return;
                  await feedbackFormRef.current.runAnalysis();
                  const next = feedbackFormRef.current.getCheckState();
                  if (
                    next.isChecked &&
                    !next.hasCheckError &&
                    next.duplicatesCount === 0 &&
                    next.questionsCount === 0
                  ) {
                    formRef.current.requestSubmit();
                  }
                }}
              >
                {checkState.isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  "Check and Submit"
                )}
              </Button>
            </div>
          ) : (
            <Button type="submit" variant="elegant" disabled={isPending} className="gap-2">
              {isPending ? (
                "Submitting..."
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {submitLabel}
                </>
              )}
            </Button>
          )}
          <Button asChild type="button" variant="outline">
            <Link href={`/platforms/${slug}`}>Cancel</Link>
          </Button>
        </motion.div>
      </form>
    </motion.div>
  );
}
