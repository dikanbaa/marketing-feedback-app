"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Calendar,
  Copy,
  ExternalLink,
  GitMerge,
  MessageCircle,
  RotateCcw,
  Save,
  ThumbsUp,
  User,
  X,
} from "lucide-react";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import {
  MAX_SCREENSHOT_TOTAL_SIZE,
  ScreenshotUpload,
} from "@/components/feedback/screenshot-upload";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { MentionsTextarea } from "@/components/ui/mentions-textarea";
import { MentionText } from "@/components/mentions/mention-text";

type FeedbackData = {
  id: string;
  title: string;
  description: string | null;
  status: FeedbackStatus;
  type: FeedbackType;
  voteScore: number;
  createdAt: Date;
  platform: { name: string; slug: string };
  author: { name: string | null; email: string | null };
  duplicateOf: { id: string; title: string } | null;
};

type CommentData = {
  id: string;
  content: string;
  isOfficial: boolean;
  createdAt: Date;
  user: { name: string | null; email: string | null };
  screenshots: { id: string; filename: string }[];
};

type UpvoteData = {
  id: string;
  createdAt: Date;
  user: { name: string | null; email: string | null };
};

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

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

const itemVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 24,
    },
  },
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function getDisplayName(user: { name: string | null; email: string | null }) {
  return user.name ?? user.email ?? "Unknown";
}

function getInitials(user: { name: string | null; email: string | null }) {
  const base = user.name ?? user.email?.split("@")[0] ?? "U";
  const trimmed = base.trim();
  if (!trimmed) return "U";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function FeedbackDetail({
  feedback,
  comments,
  upvotes,
  error,
  updateStatusAction,
  mergeDuplicateAction,
  clearDuplicateAction,
  addCommentAction,
}: {
  feedback: FeedbackData;
  comments: CommentData[];
  upvotes: UpvoteData[];
  error?: string;
  updateStatusAction: (input: {
    feedbackId: string;
    status: FeedbackStatus;
  }) => Promise<void>;
  mergeDuplicateAction: (input: {
    sourceFeedbackId: string;
    targetFeedbackId: string;
  }) => Promise<void>;
  clearDuplicateAction: (input: { feedbackId: string }) => Promise<void>;
  addCommentAction: (formData: FormData) => Promise<void>;
}) {
  const [isIssueIdCopied, setIsIssueIdCopied] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [votesPage, setVotesPage] = React.useState(1);

  React.useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    setVotesPage(1);
  }, [upvotes.length]);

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

  const votesPageSize = 8;
  const totalVotes = upvotes.length;
  const totalVotePages = Math.max(1, Math.ceil(totalVotes / votesPageSize));
  const clampedVotesPage = Math.min(votesPage, totalVotePages);
  const votesSliceStart = (clampedVotesPage - 1) * votesPageSize;
  const votesSliceEnd = votesSliceStart + votesPageSize;

  React.useEffect(() => {
    if (votesPage !== clampedVotesPage) {
      setVotesPage(clampedVotesPage);
    }
  }, [votesPage, clampedVotesPage]);

  const visibleUpvotes = React.useMemo(
    () => upvotes.slice(votesSliceStart, votesSliceEnd),
    [upvotes, votesSliceStart, votesSliceEnd]
  );
  const voteRange = React.useMemo(() => {
    if (!totalVotes) {
      return { start: 0, end: 0, total: 0 };
    }
    return {
      start: votesSliceStart + 1,
      end: Math.min(votesSliceEnd, totalVotes),
      total: totalVotes,
    };
  }, [votesSliceStart, votesSliceEnd, totalVotes]);
  const votePaginationItems = React.useMemo(() => {
    if (totalVotePages <= 1) return [];
    const pages = [
      1,
      totalVotePages,
      clampedVotesPage - 1,
      clampedVotesPage,
      clampedVotesPage + 1,
    ].filter((page) => page >= 1 && page <= totalVotePages);
    const uniquePages = Array.from(new Set(pages)).sort((a, b) => a - b);
    const items: Array<number | "ellipsis"> = [];
    for (const page of uniquePages) {
      const last = items[items.length - 1];
      if (typeof last === "number" && page - last > 1) {
        items.push("ellipsis");
      }
      items.push(page);
    }
    return items;
  }, [clampedVotesPage, totalVotePages]);
  const isVotesPrevDisabled = clampedVotesPage <= 1;
  const isVotesNextDisabled = clampedVotesPage >= totalVotePages;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Back link */}
      <motion.div variants={itemVariants}>
        <Link
          href="/admin/feedback"
          className="group inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Back to feedback
        </Link>
      </motion.div>

      {/* Header */}
      <motion.div variants={itemVariants} className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {feedback.title}
        </h1>

        {/* Meta info */}
        <div className="flex flex-wrap items-center gap-3">
          {feedback.type !== "SUCCESS" ? <StatusBadge status={feedback.status} /> : null}
          <TypeBadge type={feedback.type} />
          {feedback.duplicateOf && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
              <Copy className="h-3 w-3" />
              Duplicate
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={handleCopyIssueId}
          >
            <Copy className="h-4 w-4" />
            {isIssueIdCopied ? "Copied" : "Copy Issue ID"}
          </Button>
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            {feedback.platform.name}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ThumbsUp className="h-4 w-4" />
            {feedback.voteScore} likes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <User className="h-4 w-4" />
            {feedback.author.name ?? feedback.author.email ?? "Unknown"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {formatDate(feedback.createdAt)}
          </span>
        </div>
      </motion.div>

      {/* Error message */}
      {error && error !== "comment_invalid" && (
        <motion.div variants={itemVariants}>
          <ErrorMessage showIcon className="rounded-xl">
            {error === "self_merge"
              ? "You cannot merge an item into itself."
              : "Something went wrong. Please try again."}
          </ErrorMessage>
        </motion.div>
      )}

      {/* Description card */}
      {feedback.description && (
        <motion.div
          variants={itemVariants}
          className="rounded-xl border bg-card p-6"
        >
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Description
          </h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
            <MentionText text={feedback.description} />
          </p>
        </motion.div>
      )}

      {/* Discussion card */}
      <motion.div
        variants={itemVariants}
        className="rounded-xl border bg-card p-6"
      >
        <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          <MessageCircle className="h-4 w-4" />
          Discussion
          {comments.length > 0 && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
              {comments.length}
            </span>
          )}
        </h2>

        <div className="space-y-6">
          {error === "comment_invalid" && (
            <ErrorMessage>Please enter a comment.</ErrorMessage>
          )}

          <CommentForm feedbackId={feedback.id} addCommentAction={addCommentAction} />

          {comments.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No comments yet. Start the conversation!
            </p>
          ) : (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div
                  key={comment.id}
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
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {/* Upvotes card */}
      <motion.div
        variants={itemVariants}
        className="rounded-xl border bg-card p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Upvotes
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {totalVotes > 0 ? (
              <span className="text-xs text-muted-foreground">
                Showing {voteRange.start}-{voteRange.end} of {voteRange.total}
              </span>
            ) : null}
            <Badge variant="secondary" className="gap-1.5">
              <ThumbsUp className="h-3.5 w-3.5" />
              {upvotes.length} total
            </Badge>
          </div>
        </div>

        {upvotes.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No upvotes yet.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {visibleUpvotes.map((vote) => (
              <div
                key={vote.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background/50 p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>{getInitials(vote.user)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {getDisplayName(vote.user)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Upvoted this feedback
                    </p>
                  </div>
                </div>
                <Badge variant="outline">{formatDate(vote.createdAt)}</Badge>
              </div>
            ))}
          </div>
        )}

        {totalVotePages > 1 ? (
          <div className="mt-6 border-t pt-4">
            <Pagination>
              <PaginationContent className="flex-wrap">
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    aria-disabled={isVotesPrevDisabled}
                    tabIndex={isVotesPrevDisabled ? -1 : 0}
                    className={
                      isVotesPrevDisabled ? "pointer-events-none opacity-50" : undefined
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      if (!isVotesPrevDisabled) {
                        setVotesPage(clampedVotesPage - 1);
                      }
                    }}
                  />
                </PaginationItem>
                {votePaginationItems.map((item, index) =>
                  item === "ellipsis" ? (
                    <PaginationItem key={`votes-ellipsis-${index}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={item}>
                      <PaginationLink
                        href="#"
                        isActive={item === clampedVotesPage}
                        onClick={(event) => {
                          event.preventDefault();
                          setVotesPage(item);
                        }}
                      >
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  )
                )}
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    aria-disabled={isVotesNextDisabled}
                    tabIndex={isVotesNextDisabled ? -1 : 0}
                    className={
                      isVotesNextDisabled ? "pointer-events-none opacity-50" : undefined
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      if (!isVotesNextDisabled) {
                        setVotesPage(clampedVotesPage + 1);
                      }
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        ) : null}
      </motion.div>

      {/* Status card */}
      <motion.div
        variants={itemVariants}
        className="rounded-xl border bg-card p-6"
      >
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Update Status
        </h2>
        <form
          action={async (formData) => {
            const status =
              (formData.get("status") as FeedbackStatus | null) ?? feedback.status;
            await updateStatusAction({
              feedbackId: feedback.id,
              status,
            });
          }}
          className="flex flex-wrap items-end gap-4"
        >
          <div className="min-w-[180px] space-y-2">
            <label
              htmlFor="status"
              className="text-sm font-medium text-foreground"
            >
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue={feedback.status}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="NEW">New</option>
              <option value="UNDER_REVIEW">Under review</option>
              <option value="PLANNED">Planned</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="FIXED">Fixed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DECLINED">Declined</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="gap-2">
              <Save className="h-4 w-4" />
              Update status
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link href={`/feedback/${feedback.id}`}>
                <ExternalLink className="h-4 w-4" />
                View public page
              </Link>
            </Button>
          </div>
        </form>
      </motion.div>

      {/* Duplicates card */}
      <motion.div
        variants={itemVariants}
        className="rounded-xl border bg-card p-6"
      >
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Duplicate Management
        </h2>

        <div className="space-y-6">
          {/* Current duplicate status */}
          {feedback.duplicateOf ? (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
              <p className="mb-3 text-sm">
                This item is marked as a duplicate of{" "}
                <Link
                  className="font-medium text-primary underline-offset-2 hover:underline"
                  href={`/admin/feedback/${feedback.duplicateOf.id}`}
                >
                  {feedback.duplicateOf.title}
                </Link>
              </p>
              <form
                action={async () => {
                  await clearDuplicateAction({ feedbackId: feedback.id });
                }}
              >
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                >
                  <RotateCcw className="h-4 w-4" />
                  Clear duplicate link
                </Button>
              </form>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              This item is not currently marked as a duplicate.
            </p>
          )}

          {/* Merge form */}
          <div className="border-t pt-6">
            <form
              action={async (formData) => {
                await mergeDuplicateAction({
                  sourceFeedbackId: feedback.id,
                  targetFeedbackId: String(
                    formData.get("targetFeedbackId") ?? ""
                  ),
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <label
                  htmlFor="targetFeedbackId"
                  className="text-sm font-medium"
                >
                  Merge into another item
                </label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="targetFeedbackId"
                    name="targetFeedbackId"
                    placeholder="Target feedback ID..."
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="destructive" className="gap-2">
                    <GitMerge className="h-4 w-4" />
                    Merge duplicates
                  </Button>
                </div>
              </div>
              <p className="max-w-lg text-xs text-muted-foreground">
                This transfers likes from this item to the target when possible
                and marks this item as a duplicate. This action cannot be easily
                undone.
              </p>
            </form>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function CommentForm({
  feedbackId,
  addCommentAction,
}: {
  feedbackId: string;
  addCommentAction: (formData: FormData) => Promise<void>;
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
          await addCommentAction(formData);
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
        key={`admin-comment-screenshots-${formKey}`}
        onChange={(files) => {
          screenshotsRef.current = files;
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            name="isOfficial"
            className="h-4 w-4 rounded border-input accent-primary"
            disabled={isPending}
          />
          Mark as official response
        </label>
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
