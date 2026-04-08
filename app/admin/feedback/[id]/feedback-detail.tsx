"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  GitMerge,
  ImageIcon,
  FileText,
  Link2,
  MessageCircle,
  RotateCcw,
  Save,
  Tag,
  ThumbsUp,
  User,
  X,
  XCircle,
} from "lucide-react";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { LabelBadge } from "@/components/feedback/label-badge";
import { CommentActions, CommentEditForm } from "@/components/feedback/comment-actions";
import { CommentComposer } from "@/components/feedback/comment-composer";
import { CommentScreenshotGallery } from "@/components/feedback/comment-screenshot-gallery";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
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
import { MentionText } from "@/components/mentions/mention-text";
import { BuildWithSubstrate } from "@/components/feedback/build-with-substrate";

type FeedbackData = {
  id: string;
  title: string;
  description: string | null;
  status: FeedbackStatus;
  type: FeedbackType;
  voteScore: number;
  createdAt: Date;
  platformId: string;
  platform: { name: string; slug: string; githubRepos?: { owner: string; repo: string }[] };
  author: { name: string | null; email: string | null };
  duplicateOf: { id: string; title: string } | null;
  screenshots: { id: string; filename: string }[];
  attachments?: { id: string; filename: string; mimeType: string; size: number }[];
};

type CommentData = {
  id: string;
  content: string;
  isOfficial: boolean;
  editedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  user: { name: string | null; email: string | null };
  screenshots: { id: string; filename: string }[];
};

type UpvoteData = {
  id: string;
  createdAt: Date;
  user: { name: string | null; email: string | null };
};

type PlatformOption = {
  id: string;
  name: string;
};

type ReopenRequestData = {
  id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: Date;
  reviewedAt: Date | null;
  requester: { name: string | null; email: string | null };
  reviewedBy: { name: string | null; email: string | null } | null;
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
  platforms,
  error,
  sessionUserId,
  updateStatusAction,
  mergeDuplicateAction,
  clearDuplicateAction,
  moveFeedbackAction,
  addCommentAction,
  labels,
  availableLabels,
  addLabelAction,
  removeLabelAction,
  reopenRequests,
}: {
  feedback: FeedbackData;
  comments: CommentData[];
  upvotes: UpvoteData[];
  platforms: PlatformOption[];
  error?: string;
  sessionUserId: string;
  updateStatusAction: (input: {
    feedbackId: string;
    status: FeedbackStatus;
  }) => Promise<void>;
  mergeDuplicateAction: (input: {
    sourceFeedbackId: string;
    targetFeedbackId: string;
  }) => Promise<void>;
  clearDuplicateAction: (input: { feedbackId: string }) => Promise<void>;
  moveFeedbackAction: (input: {
    feedbackId: string;
    targetPlatformId: string;
  }) => Promise<void>;
  addCommentAction: (formData: FormData) => Promise<void>;
  labels?: { id: string; name: string; color: string }[];
  availableLabels?: { id: string; name: string; color: string }[];
  addLabelAction?: (input: { feedbackId: string; labelId: string }) => Promise<void>;
  removeLabelAction?: (input: { feedbackId: string; labelId: string }) => Promise<void>;
  reopenRequests?: ReopenRequestData[];
}) {
  const [localComments, setLocalComments] = React.useState(comments);
  const [editingCommentId, setEditingCommentId] = React.useState<string | null>(null);
  const [isIssueIdCopied, setIsIssueIdCopied] = React.useState(false);
  const [isLinkCopied, setIsLinkCopied] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkCopyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [votesPage, setVotesPage] = React.useState(1);
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");
  const safeFromParam =
    fromParam && fromParam.startsWith("/") && !fromParam.startsWith("//")
      ? fromParam
      : null;
  const backHref = safeFromParam ?? `/platforms/${feedback.platform.slug}`;

  React.useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      if (linkCopyTimeoutRef.current) {
        clearTimeout(linkCopyTimeoutRef.current);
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

  const handleCopyLink = async () => {
    if (!navigator?.clipboard?.writeText) return;
    try {
      const url = `${window.location.origin}/feedback/${feedback.id}`;
      await navigator.clipboard.writeText(url);
      setIsLinkCopied(true);
      if (linkCopyTimeoutRef.current) {
        clearTimeout(linkCopyTimeoutRef.current);
      }
      linkCopyTimeoutRef.current = setTimeout(() => {
        setIsLinkCopied(false);
      }, 2000);
    } catch {
      setIsLinkCopied(false);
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
          href={backHref}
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
            <span className="inline-flex items-center gap-1 rounded-full border border-service-degraded/20 bg-service-degraded/10 px-2.5 py-0.5 text-xs font-medium text-service-degraded">
              <Copy className="h-3 w-3" />
              Duplicate
            </span>
          )}
          {labels?.map((label) => (
            <LabelBadge key={label.id} name={label.name} color={label.color} />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(feedback.platform.githubRepos?.length ?? 0) > 0 ? (
            <BuildWithSubstrate
              feedbackId={feedback.id}
              repo={`${feedback.platform.githubRepos![0].owner}/${feedback.platform.githubRepos![0].repo}`}
              title={feedback.title}
              description={feedback.description ?? ""}
            />
          ) : null}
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={handleCopyLink}
          >
            <Link2 className="h-4 w-4" />
            {isLinkCopied ? "Copied" : "Copy Link"}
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
          <span className="inline-flex items-center gap-1.5" suppressHydrationWarning>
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
              : error === "same_platform"
                ? "This feedback is already on the selected platform."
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


      {/* Reopen Requests */}
      {reopenRequests && reopenRequests.length > 0 && (
        <motion.div variants={itemVariants}>
          <ReopenRequestsSection initialRequests={reopenRequests} />
        </motion.div>
      )}

      {/* Screenshots */}
      {feedback.screenshots.length > 0 && (
        <motion.div variants={itemVariants}>
          <ScreenshotGallery screenshots={feedback.screenshots} />
        </motion.div>
      )}
      {/* Attachments */}
      {feedback.attachments && feedback.attachments.length > 0 && (
        <motion.div variants={itemVariants}>
          <AttachmentList attachments={feedback.attachments} />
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
          {localComments.length > 0 && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
              {comments.length}
            </span>
          )}
        </h2>

        <div className="space-y-6">
          {error === "comment_invalid" && (
            <ErrorMessage>Please enter a comment.</ErrorMessage>
          )}

          <CommentComposer
            feedbackId={feedback.id}
            onSubmit={addCommentAction}
            showOfficialToggle
            screenshotKeyPrefix="admin-comment-screenshots"
          />

          {localComments.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No comments yet. Start the conversation!
            </p>
          ) : (
            <div className="space-y-4">
              {localComments.map((comment) => (
                <div
                  key={comment.id}
                  className={`rounded-lg border p-4 ${
                    comment.isOfficial
                      ? "border-primary/30 bg-primary/5"
                      : "bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium text-foreground">
                        {comment.user.name ?? comment.user.email ?? "Unknown"}
                      </span>
                      <span className="text-muted-foreground" suppressHydrationWarning>
                        {formatDate(comment.createdAt)}
                      </span>
                      {comment.editedAt && (
                        <span className="text-xs text-muted-foreground/70" suppressHydrationWarning>
                          (edited)
                        </span>
                      )}
                      {comment.isOfficial && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                          Official
                        </span>
                      )}
                    </div>
                    <CommentActions
                      commentId={comment.id}
                      feedbackId={feedback.id}
                      content={comment.content}
                      createdAt={comment.createdAt}
                      isAuthor={sessionUserId === comment.userId}
                      isAdmin
                      onEditStart={() => setEditingCommentId(comment.id)}
                    />
                  </div>
                  {editingCommentId === comment.id ? (
                    <CommentEditForm
                      initialContent={comment.content}
                      onClose={() => setEditingCommentId(null)}
                      onSave={(content) => {
                        const prev = localComments;
                        setLocalComments((cs) =>
                          cs.map((c) =>
                            c.id === comment.id
                              ? { ...c, content, editedAt: new Date() }
                              : c
                          )
                        );
                        setEditingCommentId(null);
                        fetch(`/api/feedback/${feedback.id}/comments/${comment.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ content }),
                        }).then((res) => {
                          if (!res.ok) {
                            setLocalComments(prev);
                            res.json().catch(() => ({})).then((data) => {
                              toast.error(
                                data.error === "edit_window_expired"
                                  ? "The 24-hour edit window has expired"
                                  : "Failed to update comment"
                              );
                            });
                          }
                        }).catch(() => {
                          setLocalComments(prev);
                          toast.error("Failed to update comment");
                        });
                      }}
                    />
                  ) : (
                    <>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90 leading-relaxed">
                        <MentionText text={comment.content} />
                      </p>
                      <CommentScreenshotGallery screenshots={comment.screenshots} />
                    </>
                  )}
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
                <Badge variant="outline" suppressHydrationWarning>{formatDate(vote.createdAt)}</Badge>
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


      {/* Labels card */}
      {addLabelAction && removeLabelAction && availableLabels && (
        <motion.div
          variants={itemVariants}
          className="rounded-xl border bg-card p-6"
        >
          <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <Tag className="h-4 w-4" />
            Labels
          </h2>
          <div className="space-y-4">
            {labels && labels.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {labels.map((label) => (
                  <form
                    key={label.id}
                    action={removeLabelAction.bind(null, {
                      feedbackId: feedback.id,
                      labelId: label.id,
                    })}
                  >
                    <button
                      type="submit"
                      className="group inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:border-destructive/40"
                      style={{
                        borderColor: `${label.color}40`,
                        backgroundColor: `${label.color}15`,
                        color: label.color,
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: label.color }}
                      />
                      {label.name}
                      <X className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                    </button>
                  </form>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No labels assigned.</p>
            )}
            {(() => {
              const assignedIds = new Set(labels?.map((l) => l.id) ?? []);
              const unassigned = availableLabels.filter((l) => !assignedIds.has(l.id));
              if (unassigned.length === 0) {
                if (availableLabels.length === 0) {
                  return (
                    <p className="text-sm text-muted-foreground">
                      No labels exist for this platform yet.{" "}
                      <Link
                        href={`/admin/platforms/${feedback.platformId}/labels`}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        Create labels
                      </Link>
                    </p>
                  );
                }
                return null;
              }
              return (
                <form
                  action={async (formData) => {
                    const labelId = String(formData.get("labelId") ?? "");
                    await addLabelAction({
                      feedbackId: feedback.id,
                      labelId,
                    });
                  }}
                  className="flex flex-wrap items-end gap-3"
                >
                  <div className="min-w-[180px] space-y-2">
                    <label
                      htmlFor="labelId"
                      className="text-sm font-medium text-foreground"
                    >
                      Add label
                    </label>
                    <select
                      id="labelId"
                      name="labelId"
                      defaultValue={unassigned[0].id}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      {unassigned.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button type="submit" size="sm" className="gap-2">
                    <Tag className="h-4 w-4" />
                    Add
                  </Button>
                </form>
              );
            })()}
          </div>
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
              <option value="DECLINED">Will Not Implement</option>
              <option value="NOT_A_BUG">Expected Behavior</option>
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

      {/* Move to platform card */}
      <motion.div
        variants={itemVariants}
        className="rounded-xl border bg-card p-6"
      >
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Move to Platform
        </h2>
        {(() => {
          const otherPlatforms = platforms.filter(
            (p) => p.id !== feedback.platformId
          );
          if (otherPlatforms.length === 0) {
            return (
              <p className="text-sm text-muted-foreground">
                No other platforms available.
              </p>
            );
          }
          return (
            <form
              action={async (formData) => {
                const targetPlatformId = String(
                  formData.get("targetPlatformId") ?? ""
                );
                await moveFeedbackAction({
                  feedbackId: feedback.id,
                  targetPlatformId,
                });
              }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-[180px] space-y-2">
                  <label
                    htmlFor="targetPlatformId"
                    className="text-sm font-medium text-foreground"
                  >
                    Target platform
                  </label>
                  <select
                    id="targetPlatformId"
                    name="targetPlatformId"
                    defaultValue={otherPlatforms[0].id}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {otherPlatforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <Button type="submit" variant="destructive" className="gap-2">
                  <ArrowRightLeft className="h-4 w-4" />
                  Move feedback
                </Button>
              </div>
              <p className="max-w-lg text-xs text-muted-foreground">
                Moves this feedback to the selected platform. Any linked GitHub
                issues and duplicate relationships will be removed.
              </p>
            </form>
          );
        })()}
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
            <div className="rounded-lg border border-service-degraded/20 bg-service-degraded/5 p-4">
              <p className="mb-3 text-sm">
                This item is marked as a duplicate of{" "}
              <Link
                className="font-medium text-primary underline-offset-2 hover:underline"
                href={
                  safeFromParam
                    ? `/admin/feedback/${feedback.duplicateOf.id}?from=${encodeURIComponent(
                        safeFromParam
                      )}`
                    : `/admin/feedback/${feedback.duplicateOf.id}`
                }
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


function ReopenRequestsSection({
  initialRequests,
}: {
  initialRequests: ReopenRequestData[];
}) {
  const [requests, setRequests] = React.useState(initialRequests);
  const [processing, setProcessing] = React.useState<string | null>(null);

  const handleAction = async (requestId: string, action: "approve" | "reject") => {
    setProcessing(requestId);
    try {
      const res = await fetch(`/api/admin/reopen-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const newStatus = action === "approve" ? "APPROVED" : "REJECTED";
        setRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? { ...r, status: newStatus as ReopenRequestData["status"], reviewedAt: new Date() }
              : r
          )
        );
        if (action === "approve") {
          window.location.reload();
        }
      }
    } catch {
      /* empty */
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="rounded-xl border bg-card p-6">
      <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        <RotateCcw className="h-4 w-4" />
        Reopen Requests
        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
          {requests.length}
        </span>
      </h2>
      <div className="space-y-3">
        {requests.map((request) => {
          const statusIcon =
            request.status === "PENDING" ? Clock :
            request.status === "APPROVED" ? CheckCircle2 : XCircle;
          const StatusIcon = statusIcon;
          const badgeVariant =
            request.status === "PENDING" ? "secondary" as const :
            request.status === "APPROVED" ? "default" as const : "destructive" as const;
          return (
            <div
              key={request.id}
              className="rounded-lg border bg-background/50 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">
                    {request.requester.name ?? request.requester.email ?? "Unknown"}
                  </span>
                  <span className="text-muted-foreground" suppressHydrationWarning>
                    {formatDate(request.createdAt)}
                  </span>
                </div>
                <Badge variant={badgeVariant} className="gap-1">
                  <StatusIcon className="h-3 w-3" />
                  {request.status === "PENDING" ? "Pending" : request.status === "APPROVED" ? "Approved" : "Rejected"}
                </Badge>
              </div>
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                {request.reason}
              </p>
              {request.reviewedBy && request.reviewedAt && (
                <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                  Reviewed by {request.reviewedBy.name ?? request.reviewedBy.email ?? "Admin"}{" "}
                  on {formatDate(request.reviewedAt)}
                </p>
              )}
              {request.status === "PENDING" && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    className="gap-1.5"
                    disabled={processing === request.id}
                    onClick={() => handleAction(request.id, "approve")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {processing === request.id ? "Processing..." : "Approve"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    disabled={processing === request.id}
                    onClick={() => handleAction(request.id, "reject")}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}


function ScreenshotGallery({ screenshots }: { screenshots: { id: string; filename: string }[] }) {
  const [lightbox, setLightbox] = React.useState<string | null>(null);

  if (screenshots.length === 0) return null;

  return (
    <>
      <div className="rounded-xl border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          <ImageIcon className="h-4 w-4" />
          Screenshots
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
            {screenshots.length}
          </span>
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {screenshots.map((screenshot, index) => (
            <motion.button
              key={screenshot.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => setLightbox(screenshot.id)}
              aria-label={`View screenshot: ${screenshot.filename}`}
              className="group relative aspect-video overflow-hidden rounded-lg border bg-muted transition-all hover:ring-2 hover:ring-primary hover:ring-offset-2"
            >
              <Image
                src={`/api/screenshots/${screenshot.id}`}
                alt="Uploaded screenshot"
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover transition-transform group-hover:scale-105"
                unoptimized
              />
            </motion.button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setLightbox(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Screenshot preview"
            className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/90 p-4 backdrop-blur-sm"
          >
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              onClick={() => setLightbox(null)}
              aria-label="Close preview"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-primary-foreground/10 text-primary-foreground transition-colors hover:bg-primary-foreground/20"
            >
              <X className="h-5 w-5" />
            </motion.button>
            <motion.img
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              src={`/api/screenshots/${lightbox}`}
              alt="Full size view of uploaded screenshot"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentList({ attachments }: { attachments: { id: string; filename: string; mimeType: string; size: number }[] }) {
  if (attachments.length === 0) return null;

  return (
    <div className="rounded-xl border bg-card p-6">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        <FileText className="h-4 w-4" />
        Attachments
        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
          {attachments.length}
        </span>
      </h2>
      <div className="space-y-2">
        {attachments.map((attachment, index) => (
          <motion.a
            key={attachment.id}
            href={`/api/attachments/${attachment.id}`}
            download={attachment.filename}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-center gap-3 rounded-lg border bg-background/50 px-4 py-3 transition-colors hover:bg-muted/50"
          >
            <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{attachment.filename}</p>
              <p className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</p>
            </div>
          </motion.a>
        ))}
      </div>
    </div>
  );
}
