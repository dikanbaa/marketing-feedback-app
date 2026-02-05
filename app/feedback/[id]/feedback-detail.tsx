"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Calendar,
  Copy,
  MessageCircle,
  User,
  ImageIcon,
  X,
  Pencil,
  Eye,
  EyeOff,
} from "lucide-react";
import type { Session } from "next-auth";

import { addComment } from "@/app/actions/comment";
import { setFeedbackWatchState } from "@/app/actions/watch";
import {
  MAX_SCREENSHOT_TOTAL_SIZE,
  ScreenshotUpload,
} from "@/components/feedback/screenshot-upload";
import { StatusBadge } from "@/components/feedback/status-badge";
import { SuccessSubtypeBadge } from "@/components/feedback/success-subtype-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { VoteButtons } from "@/components/feedback/vote-buttons";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { MentionsTextarea } from "@/components/ui/mentions-textarea";
import { FadeIn } from "@/components/ui/animated-container";
import { MentionText } from "@/components/mentions/mention-text";
import { type SuccessSubtype } from "@/lib/feedback/success-subtype";

type FeedbackWithRelations = {
  id: string;
  title: string;
  description: string;
  status: "NEW" | "UNDER_REVIEW" | "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DECLINED" | "FIXED" | "SHIPPED";
  type: "BUG" | "FEATURE" | "IMPROVEMENT" | "SUCCESS" | "OTHER";
  successSubtype: SuccessSubtype | null;
  voteScore: number;
  createdAt: Date;
  authorId: string;
  platform: { name: string; slug: string };
  author: { name: string | null; email: string | null };
  screenshots: { id: string; filename: string }[];
};

type CommentWithUser = {
  id: string;
  content: string;
  isOfficial: boolean;
  createdAt: Date;
  user: { name: string | null; email: string | null };
  screenshots: { id: string; filename: string }[];
};

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(d);
}

const MAX_SCREENSHOT_TOTAL_MB = Math.round(MAX_SCREENSHOT_TOTAL_SIZE / (1024 * 1024));

function getCommentSubmitError(error: unknown) {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    if (message.includes("body exceeded") || message.includes("body size limit")) {
      return `Your comment is too large. Please keep screenshots under ${MAX_SCREENSHOT_TOTAL_MB}MB total.`;
    }
  }
  return "Unable to post comment right now. Please try again.";
}

function isNextRedirectError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT");
}

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 260,
      damping: 20,
    },
  },
};

export function FeedbackDetail({
  feedback,
  comments,
  canVote,
  existingVote,
  session,
  error,
  isWatching,
  watcherCount,
}: {
  feedback: FeedbackWithRelations;
  comments: CommentWithUser[];
  canVote: boolean;
  existingVote: { value: number } | null;
  session: Session | null;
  error?: string;
  isWatching: boolean;
  watcherCount: number;
}) {
  const canEdit = session?.user?.id === feedback.authorId;
  const isAdmin = session?.user?.role === "ADMIN";
  const isOwner = session?.user?.id === feedback.authorId;
  const [isIssueIdCopied, setIsIssueIdCopied] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isWatchPending, startWatchTransition] = React.useTransition();

  React.useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleCopyIssueId = async () => {
    if (!navigator?.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(feedback.id);
      setIsIssueIdCopied(true);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        setIsIssueIdCopied(false);
      }, 2000);
    } catch {
      setIsIssueIdCopied(false);
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Back link */}
      <motion.div variants={itemVariants}>
        <Link
          href={`/platforms/${feedback.platform.slug}`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {feedback.platform.name}
        </Link>
      </motion.div>

      {/* Header */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight">{feedback.title}</h1>
          {canEdit || isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleCopyIssueId}
                >
                  <Copy className="h-3.5 w-3.5" />
                  {isIssueIdCopied ? "Copied" : "Copy Issue ID"}
                </Button>
              ) : null}
              {canEdit ? (
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <Link href={`/feedback/${feedback.id}/edit`}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {feedback.type !== "SUCCESS" ? <StatusBadge status={feedback.status} /> : null}
          <TypeBadge type={feedback.type} />
          {feedback.type === "SUCCESS" && feedback.successSubtype ? (
            <SuccessSubtypeBadge subtype={feedback.successSubtype} size="md" />
          ) : null}
          <span className="h-4 w-px bg-border" />
          <VoteButtons
            feedbackId={feedback.id}
            initialScore={feedback.voteScore}
            initialUserVote={existingVote?.value === 1 ? 1 : null}
            canVote={canVote}
            isOwner={isOwner}
          />
          <span className="h-4 w-px bg-border" />
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Eye className="h-3.5 w-3.5" />
              {watcherCount} watching
            </Badge>
            {session?.user ? (
              <form
                action={() => {
                  startWatchTransition(async () => {
                    await setFeedbackWatchState({
                      feedbackId: feedback.id,
                      watching: !isWatching,
                    });
                  });
                }}
              >
                <Button
                  type="submit"
                  size="sm"
                  variant={isWatching ? "secondary" : "outline"}
                  disabled={isWatchPending}
                  className="gap-1.5"
                >
                  {isWatching ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Watching
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Watch
                    </>
                  )}
                </Button>
              </form>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {formatDate(feedback.createdAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <User className="h-4 w-4" />
            {feedback.author.name ?? feedback.author.email ?? "Unknown"}
          </span>
        </div>
      </motion.div>

      {/* Description Card */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-foreground/90 leading-relaxed">
              <MentionText text={feedback.description} />
            </p>
          </CardContent>
        </Card>
      </motion.div>

      {/* Screenshots */}
      {feedback.screenshots.length > 0 && (
        <motion.div variants={itemVariants}>
          <ScreenshotGallery screenshots={feedback.screenshots} />
        </motion.div>
      )}

      {/* Discussion Card */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageCircle className="h-5 w-5" />
              Discussion
              {comments.length > 0 && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
                  {comments.length}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {error === "comment_invalid" && (
              <ErrorMessage>Please enter a comment.</ErrorMessage>
            )}

            {session?.user ? (
              <CommentForm
                feedbackId={feedback.id}
                isAdmin={session.user.role === "ADMIN"}
              />
            ) : (
              <div className="rounded-lg border bg-secondary/30 p-4 text-center text-sm text-muted-foreground">
                <Link className="text-primary underline underline-offset-4" href="/login">
                  Sign in
                </Link>{" "}
                to join the discussion.
              </div>
            )}

            {comments.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No comments yet. Start the conversation!
              </div>
            ) : (
              <div className="space-y-4">
                {comments.map((comment, index) => (
                  <FadeIn
                    key={comment.id}
                    delay={index * 0.05}
                    className={`rounded-lg border p-4 ${
                      comment.isOfficial
                        ? "border-primary/30 bg-primary/5"
                        : "bg-card"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium text-foreground">
                        {comment.user.name ?? comment.user.email ?? "Unknown"}
                      </span>
                      <span className="text-muted-foreground">
                        {formatDate(comment.createdAt)}
                      </span>
                      {comment.isOfficial && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                          Official
                        </span>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90 leading-relaxed">
                      <MentionText text={comment.content} />
                    </p>
                    <CommentScreenshotGallery screenshots={comment.screenshots} />
                  </FadeIn>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}

function ScreenshotGallery({ screenshots }: { screenshots: { id: string; filename: string }[] }) {
  const [lightbox, setLightbox] = React.useState<string | null>(null);

  if (screenshots.length === 0) return null;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ImageIcon className="h-5 w-5" />
            Screenshots
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
              {screenshots.length}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {screenshots.map((screenshot, index) => (
              <motion.button
                key={screenshot.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => setLightbox(screenshot.id)}
                className="group relative aspect-video overflow-hidden rounded-lg border bg-muted transition-all hover:ring-2 hover:ring-primary hover:ring-offset-2"
              >
                <Image
                  src={`/api/screenshots/${screenshot.id}`}
                  alt={screenshot.filename}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover transition-transform group-hover:scale-105"
                  unoptimized
                />
              </motion.button>
            ))}
          </div>
        </CardContent>
      </Card>

      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          >
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              onClick={() => setLightbox(null)}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </motion.button>
            <motion.img
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              src={`/api/screenshots/${lightbox}`}
              alt="Screenshot"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function CommentForm({
  feedbackId,
  isAdmin,
}: {
  feedbackId: string;
  isAdmin: boolean;
}) {
  const [isPending, setIsPending] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  const screenshotsRef = React.useRef<File[]>([]);
  const [formKey, setFormKey] = React.useState(0);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        setSubmitError(null);
        const totalSize = screenshotsRef.current.reduce((sum, file) => sum + file.size, 0);
        if (totalSize > MAX_SCREENSHOT_TOTAL_SIZE) {
          setSubmitError(`Screenshots total size must be under ${MAX_SCREENSHOT_TOTAL_MB}MB.`);
          return;
        }
        screenshotsRef.current.forEach((file) => {
          formData.append("screenshots", file);
        });
        setIsPending(true);
        try {
          await addComment(formData);
          formRef.current?.reset();
          screenshotsRef.current = [];
          setFormKey((prev) => prev + 1);
        } catch (error) {
          if (isNextRedirectError(error)) {
            throw error;
          }
          setSubmitError(getCommentSubmitError(error));
        } finally {
          setIsPending(false);
        }
      }}
      className="space-y-4"
    >
      <input type="hidden" name="feedbackId" value={feedbackId} />
      {submitError && <ErrorMessage>{submitError}</ErrorMessage>}
      <MentionsTextarea
        key={formKey}
        name="content"
        placeholder="Share your thoughts..."
        minHeight={96}
        className="transition-shadow focus-within:shadow-md focus-within:shadow-primary/5"
        required
        disabled={isPending}
      />
      <ScreenshotUpload
        key={`comment-screenshots-${formKey}`}
        onChange={(files) => {
          screenshotsRef.current = files;
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isAdmin ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              name="isOfficial"
              className="h-4 w-4 rounded border-input accent-primary"
              disabled={isPending}
            />
            Mark as official response
          </label>
        ) : (
          <div />
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Posting..." : "Post comment"}
        </Button>
      </div>
    </form>
  );
}

function CommentScreenshotGallery({
  screenshots,
}: {
  screenshots: { id: string; filename: string }[];
}) {
  const [lightbox, setLightbox] = React.useState<string | null>(null);

  if (screenshots.length === 0) return null;

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {screenshots.map((screenshot, index) => (
          <motion.button
            key={screenshot.id}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.04 }}
            onClick={() => setLightbox(screenshot.id)}
            className="group relative aspect-video overflow-hidden rounded-lg border bg-muted transition-all hover:ring-2 hover:ring-primary/60 hover:ring-offset-2"
          >
            <Image
              src={`/api/screenshots/${screenshot.id}`}
              alt={screenshot.filename}
              fill
              sizes="(min-width: 1024px) 20vw, (min-width: 640px) 25vw, 50vw"
              className="object-cover transition-transform group-hover:scale-105"
              unoptimized
            />
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          >
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              onClick={() => setLightbox(null)}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </motion.button>
            <motion.img
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              src={`/api/screenshots/${lightbox}`}
              alt="Screenshot"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
