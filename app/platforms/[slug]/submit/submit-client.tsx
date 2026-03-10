"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Loader2, Send } from "lucide-react";

import { createFeedback } from "@/app/platforms/[slug]/submit/actions";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { PageHeader } from "@/components/ui/page-header";
import { FadeIn } from "@/components/ui/animated-container";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  runAnalysis,
  selectFeedbackFormCheckState,
  selectFeedbackFormState,
} from "@/lib/store/slices/feedback-form-slice";

export default function SubmitFeedbackClient() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const error = searchParams.get("error");
  const typeParam = searchParams.get("type");
  const initialType = typeParam === "success" ? "SUCCESS" : undefined;
  const isSuccessFlow = initialType === "SUCCESS";

  const dispatch = useAppDispatch();
  const formState = useAppSelector(selectFeedbackFormState);
  const [isPending, startTransition] = React.useTransition();
  const screenshotsRef = React.useRef<File[]>([]);
  const attachmentsRef = React.useRef<File[]>([]);
  const currentPathRef = React.useRef<string>("");
  const formRef = React.useRef<HTMLFormElement>(null);
  const [showValidation, setShowValidation] = React.useState(false);
  const [hasSubmitted, setHasSubmitted] = React.useState(false);
  const [screenshotsCount, setScreenshotsCount] = React.useState(0);
  const [attachmentsCount, setAttachmentsCount] = React.useState(0);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const checkState = useAppSelector(selectFeedbackFormCheckState);

  const isCheckStep = !checkState.isChecked;
  const submitLabel = checkState.duplicatesCount > 0 ? "Submit anyway" : "Submit feedback";
  const shouldWarnOnLeave = React.useMemo(() => {
    if (hasSubmitted || isPending) return false;
    if (!formState.platformSlug) return false;
    const hasTitle = formState.title.trim().length > 0;
    const hasDescription = formState.description.trim().length > 0;
    const hasAnswers = Object.values(formState.answers).some((value) => value.trim().length > 0);
    return hasTitle || hasDescription || hasAnswers || screenshotsCount > 0 || attachmentsCount > 0;
  }, [
    formState.platformSlug,
    formState.title,
    formState.description,
    formState.answers,
    screenshotsCount,
    attachmentsCount,
    hasSubmitted,
    isPending,
  ]);

  React.useEffect(() => {
    currentPathRef.current = `${window.location.pathname}${window.location.search}`;
  }, []);

  React.useEffect(() => {
    if (!shouldWarnOnLeave) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [shouldWarnOnLeave]);

  React.useEffect(() => {
    if (!shouldWarnOnLeave) return;

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      const anchorTarget = anchor.getAttribute("target");
      if (anchorTarget && anchorTarget !== "_self") return;

      const nextUrl = new URL(href, window.location.href);
      if (nextUrl.href === window.location.href) return;

      const ok = window.confirm(
        "You have unsaved changes. Are you sure you want to leave this page?",
      );
      if (!ok) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [shouldWarnOnLeave]);

  React.useEffect(() => {
    if (!shouldWarnOnLeave) return;

    const handlePopState = () => {
      const ok = window.confirm(
        "You have unsaved changes. Are you sure you want to leave this page?",
      );
      if (!ok) {
        router.push(currentPathRef.current);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router, shouldWarnOnLeave]);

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
        <BackLink href={`/platforms/${slug}`}>Back to platform</BackLink>
      </motion.div>

      <FadeIn delay={0.15}>
        <PageHeader
          title="Submit feedback"
          description="Share your idea, report a bug, or suggest an improvement."
        />
      </FadeIn>

      {(error || Object.keys(fieldErrors).length > 0) && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <ErrorMessage>Please fix the highlighted fields below.</ErrorMessage>
        </motion.div>
      )}

      <form
        ref={formRef}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!checkState.isChecked) {
            setShowValidation(true);
            if (!checkState.canAnalyze) return;
            const next = await dispatch(runAnalysis());
            if (!next) return;
            if (
              !next.isChecked ||
              next.hasCheckError ||
              next.duplicatesCount > 0 ||
              next.questionsCount > 0
            ) {
              return;
            }
          }
          if (!formRef.current) return;
          const formData = new FormData(formRef.current);
          screenshotsRef.current.forEach((file) => {
            formData.append("screenshots", file);
          });
          attachmentsRef.current.forEach((file) => {
            formData.append("attachments", file);
          });
          setFieldErrors({});
          setHasSubmitted(true);
          startTransition(async () => {
            const result = await createFeedback(formData);
            if (result && 'fieldErrors' in result) {
              setFieldErrors(result.fieldErrors);
              setHasSubmitted(false);
            }
          });
        }}
      >
        <input type="hidden" name="platformSlug" value={slug} />
        <FeedbackForm
          platformSlug={slug}
          initialType={initialType}
          initialSuccessSubtype={initialType === "SUCCESS" ? "SUCCESS_STORY" : null}
          onScreenshotsChange={(files) => {
            screenshotsRef.current = files;
            setScreenshotsCount(files.length);
          }}
          onAttachmentsChange={(files) => {
            attachmentsRef.current = files;
            setAttachmentsCount(files.length);
          }}
          showValidation={showValidation}
          fieldErrors={fieldErrors}
          showTypeOptions={!isSuccessFlow}
        />

        <FadeIn delay={0.3} className="flex flex-wrap gap-3">
          {isCheckStep ? (
            <div className="space-y-1">
              <Button
                type="button"
                variant="elegant"
                disabled={isPending || checkState.isAnalyzing}
                className="gap-2"
                onClick={async () => {
                  if (!formRef.current) return;
                  setShowValidation(true);
                  if (!checkState.canAnalyze) return;
                  const next = await dispatch(runAnalysis());
                  if (!next) return;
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
        </FadeIn>
      </form>
    </motion.div>
  );
}
