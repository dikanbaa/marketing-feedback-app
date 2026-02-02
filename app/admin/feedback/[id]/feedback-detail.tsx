"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Calendar,
  Copy,
  ExternalLink,
  GitMerge,
  RotateCcw,
  Save,
  ThumbsUp,
  User,
} from "lucide-react";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Input } from "@/components/ui/input";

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

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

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

export function FeedbackDetail({
  feedback,
  error,
  updateStatusAction,
  mergeDuplicateAction,
  clearDuplicateAction,
}: {
  feedback: FeedbackData;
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
}) {
  const [isIssueIdCopied, setIsIssueIdCopied] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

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
          <StatusBadge status={feedback.status} />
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
      {error && (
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
            {feedback.description}
          </p>
        </motion.div>
      )}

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
