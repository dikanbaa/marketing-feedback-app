"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Calendar,
  Copy,
  MessageCircle,
  User,
  ImageIcon,
  FileText,
  X,
  Pencil,
  Eye,
  EyeOff,
} from "lucide-react";
import type { Session } from "next-auth";

import { addComment } from "@/app/actions/comment";
import { setFeedbackWatchState } from "@/app/actions/watch";
import { CommentActions, CommentEditForm } from "@/components/feedback/comment-actions";
import { CommentComposer } from "@/components/feedback/comment-composer";
import { CommentScreenshotGallery } from "@/components/feedback/comment-screenshot-gallery";
import { ReopenRequestButton } from "@/components/feedback/reopen-request-button";
import { ReopenRequestsList } from "@/components/feedback/reopen-requests-list";
import { StatusBadge } from "@/components/feedback/status-badge";
import { SuccessSubtypeBadge } from "@/components/feedback/success-subtype-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { VoteButtons } from "@/components/feedback/vote-buttons";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { toast } from "sonner";
import { FadeIn } from "@/components/ui/animated-container";
import { MentionText } from "@/components/mentions/mention-text";
import { type SuccessSubtype } from "@/lib/feedback/success-subtype";
import { LabelBadge } from "@/components/feedback/label-badge";

type FeedbackWithRelations = {
  id: string;
  title: string;
  description: string;
  status: "NEW" | "UNDER_REVIEW" | "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DECLINED" | "FIXED" | "SHIPPED" | "NOT_A_BUG";
  type: "BUG" | "FEATURE" | "IMPROVEMENT" | "SUCCESS" | "OTHER";
  successSubtype: SuccessSubtype | null;
  voteScore: number;
  createdAt: Date;
  authorId: string;
  platform: { name: string; slug: string };
  author: { name: string | null; email: string | null };
  screenshots: { id: string; filename: string }[];
  attachments?: { id: string; filename: string; mimeType: string; size: number }[];
};

type CommentWithUser = {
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

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(d);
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
  labels,
  canRequestReopen,
}: {
  feedback: FeedbackWithRelations;
  comments: CommentWithUser[];
  canVote: boolean;
  existingVote: { value: number } | null;
  session: Session | null;
  error?: string;
  isWatching: boolean;
  watcherCount: number;
  labels?: { name: string; color: string }[];
  canRequestReopen: boolean;
}) {
  const canEdit = session?.user?.id === feedback.authorId;
  const isAdmin = session?.user?.role === "ADMIN";
  const isOwner = session?.user?.id === feedback.authorId;
  const [localComments, setLocalComments] = React.useState(comments);
  const [editingCommentId, setEditingCommentId] = React.useState<string | null>(null);
  const [isIssueIdCopied, setIsIssueIdCopied] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isWatchPending, startWatchTransition] = React.useTransition();
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");
  const safeFromParam =
    fromParam && fromParam.startsWith("/") && !fromParam.startsWith("//")
      ? fromParam
      : null;
  const backHref = safeFromParam ?? `/platforms/${feedback.platform.slug}`;
  const backLabel = safeFromParam ? "Back to list" : `Back to ${feedback.platform.name}`;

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
          href={backHref}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      </motion.div>

      {/* Header */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight">{feedback.title}</h1>
          {canEdit || isAdmin || canRequestReopen ? (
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
              {canRequestReopen ? (
                <ReopenRequestButton feedbackId={feedback.id} />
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
          {labels?.map((label) => (
            <LabelBadge key={label.name} name={label.name} color={label.color} />
          ))}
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
          <span className="inline-flex items-center gap-1.5" suppressHydrationWarning>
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

      {/* Attachments */}
      {feedback.attachments && feedback.attachments.length > 0 && (
        <motion.div variants={itemVariants}>
          <AttachmentList attachments={feedback.attachments} />
        </motion.div>
      )}

      {/* Reopen Requests */}
      <motion.div variants={itemVariants}>
        <ReopenRequestsList feedbackId={feedback.id} />
      </motion.div>

      {/* Discussion Card */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageCircle className="h-5 w-5" />
              Discussion
              {localComments.length > 0 && (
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
              <CommentComposer
                feedbackId={feedback.id}
                onSubmit={addComment}
                showOfficialToggle={session.user.role === "ADMIN"}
              />
            ) : (
              <div className="rounded-lg border bg-secondary/30 p-4 text-center text-sm text-muted-foreground">
                <Link className="text-primary underline underline-offset-4" href="/login">
                  Sign in
                </Link>{" "}
                to join the discussion.
              </div>
            )}

            {localComments.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No comments yet. Start the conversation!
              </div>
            ) : (
              <div className="space-y-4">
                {localComments.map((comment, index) => (
                  <FadeIn
                    key={comment.id}
                    delay={index * 0.05}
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
                      {session?.user && (
                        <CommentActions
                          commentId={comment.id}
                          feedbackId={feedback.id}
                          content={comment.content}
                          createdAt={comment.createdAt}
                          isAuthor={session.user.id === comment.userId}
                          isAdmin={session.user.role === "ADMIN"}
                          onEditStart={() => setEditingCommentId(comment.id)}
                        />
                      )}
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
        </CardContent>
      </Card>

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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileText className="h-5 w-5" />
          Attachments
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
            {attachments.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {attachments.map((attachment, index) => (
            <motion.a
              key={attachment.id}
              href={`/api/attachments/${attachment.id}`}
              download={attachment.filename}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="flex items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3 transition-colors hover:bg-muted/60"
            >
              <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{attachment.filename}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</p>
              </div>
            </motion.a>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

