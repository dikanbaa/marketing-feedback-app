"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { ThumbsUp, MessageCircle, Clock, Trophy } from "lucide-react";
import { toast } from "sonner";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { SuccessSubtypeBadge } from "@/components/feedback/success-subtype-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { type SuccessSubtype } from "@/lib/feedback/success-subtype";
import { cn } from "@/lib/utils";
import { LabelBadge } from "@/components/feedback/label-badge";
import {
  rememberScrollPosition,
  useReturnToScrollPosition,
} from "@/components/ui/back-link";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { hydrateVotes, selectVoteEntry, toggleVote } from "@/lib/store/slices/votes-slice";

type FeedbackItem = {
  id: string;
  authorId: string;
  title: string;
  description: string;
  status: FeedbackStatus;
  type: FeedbackType;
  voteScore: number;
  createdAt: Date;
  userVote: 1 | null;
  commentCount: number;
  authorName: string;
  successSubtype: SuccessSubtype | null;
  platform?: { name: string; slug: string };
  labels?: { name: string; color: string }[];
};

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 400,
      damping: 28,
    },
  },
};

function formatRelativeDate(date: Date) {
  const now = new Date();
  const diff = now.getTime() - new Date(date).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function FeedbackList({
  items,
  canVote,
  detailHrefBase = "/feedback",
  currentUserId,
  variant = "standard",
  includeReturnTo = false,
}: {
  items: FeedbackItem[];
  canVote: boolean;
  detailHrefBase?: string;
  currentUserId?: string | null;
  variant?: "standard" | "success";
  includeReturnTo?: boolean;
}) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const returnTo = queryString ? `${pathname}?${queryString}` : pathname;
  const isReturningToList = useReturnToScrollPosition(returnTo);

  React.useEffect(() => {
    dispatch(
      hydrateVotes(
        items.map((item) => ({
          feedbackId: item.id,
          score: item.voteScore,
          userVote: item.userVote,
        })),
      ),
    );
  }, [dispatch, items]);

  return (
    <motion.div
      variants={containerVariants}
      initial={isReturningToList ? "visible" : "hidden"}
      animate="visible"
      className={cn(
        variant === "success" ? "grid gap-4 md:grid-cols-2" : "space-y-2"
      )}
    >
      {items.map((feedback) => (
        <FeedbackCard
          key={feedback.id}
          feedback={feedback}
          canVote={canVote}
          detailHrefBase={detailHrefBase}
          returnTo={returnTo}
          currentUserId={currentUserId}
          variant={variant}
          includeReturnTo={includeReturnTo}
        />
      ))}
    </motion.div>
  );
}

function FeedbackCard({
  feedback,
  canVote,
  detailHrefBase,
  returnTo,
  currentUserId,
  variant,
  includeReturnTo,
}: {
  feedback: FeedbackItem;
  canVote: boolean;
  detailHrefBase: string;
  returnTo: string;
  currentUserId?: string | null;
  variant: "standard" | "success";
  includeReturnTo: boolean;
}) {
  const dispatch = useAppDispatch();
  const voteEntry = useAppSelector((state) => selectVoteEntry(state, feedback.id));
  const score = voteEntry?.score ?? Math.max(0, feedback.voteScore);
  const userVote = voteEntry?.userVote ?? feedback.userVote;
  const isPending = voteEntry?.isPending ?? false;
  const isOwner = Boolean(currentUserId && feedback.authorId === currentUserId);

  const detailHref = (() => {
    const base = `${detailHrefBase}/${feedback.id}`;
    const shouldIncludeReturnTo = includeReturnTo || detailHrefBase === "/admin/feedback";
    if (shouldIncludeReturnTo && returnTo) {
      return `${base}?from=${encodeURIComponent(returnTo)}`;
    }
    return base;
  })();

  function handleDetailNavigate() {
    rememberScrollPosition(returnTo);
  }

  function handleVote(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (isOwner) {
      toast.info("You can't upvote your own feedback.");
      return;
    }
    if (!canVote || isPending) return;
    dispatch(toggleVote({ feedbackId: feedback.id, canVote }));
  }

  if (variant === "success") {
    return (
      <motion.article variants={itemVariants} aria-label={feedback.title}>
        <Card
          className={cn(
            "group relative cursor-pointer overflow-hidden border-type-success/20 bg-gradient-to-br from-type-success/10 via-card to-card py-5 shadow-sm transition-all duration-200 hover:border-type-success/40 hover:shadow-lg hover:shadow-primary/10 card-glow"
          )}
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-type-success/15 blur-2xl opacity-70 transition-opacity duration-300 group-hover:opacity-100" />
          <CardHeader className="relative pb-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-type-success/20 bg-type-success/10 text-type-success">
                    <Trophy className="h-4 w-4" />
                  </span>
                  {feedback.successSubtype ? (
                    <SuccessSubtypeBadge
                      subtype={feedback.successSubtype}
                      size="md"
                    />
                  ) : (
                    <TypeBadge
                      type={feedback.type}
                      showIcon={false}
                      animate={false}
                    />
                  )}
                </div>
                <CardTitle className="text-lg leading-snug tracking-tight transition-colors group-hover:text-primary">
                  <Link
                    href={detailHref}
                    onClick={handleDetailNavigate}
                    className="after:absolute after:inset-0"
                  >
                    {feedback.title}
                  </Link>
                </CardTitle>
              </div>
              <button
                type="button"
                onClick={handleVote}
                disabled={!canVote || isPending}
                aria-label={userVote === 1 ? "Remove vote" : "Upvote"}
                aria-disabled={isOwner || !canVote || isPending}
                className={cn(
                  "relative z-10 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-all",
                  "bg-background/80 text-muted-foreground",
                  canVote && !isOwner && "hover:border-primary/40 hover:text-foreground",
                  userVote === 1 && "border-vote-up/30 bg-vote-up/10 text-vote-up",
                  isPending && "opacity-60",
                  isOwner && "cursor-not-allowed opacity-60"
                )}
              >
                <ThumbsUp
                  className={cn(
                    "h-3.5 w-3.5",
                    userVote === 1 ? "text-vote-up" : "text-muted-foreground"
                  )}
                />
                <span>{score}</span>
              </button>
            </div>
          </CardHeader>
          <CardContent className="relative space-y-3 pt-0">
            <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
              {feedback.description}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {feedback.platform ? (
                <Link
                  href={`/platforms/${feedback.platform.slug}`}
                  onClick={(event) => event.stopPropagation()}
                  className="relative z-10 inline-flex"
                >
                  <Badge variant="outline">{feedback.platform.name}</Badge>
                </Link>
              ) : null}
              {feedback.labels?.map((label) => (
                <LabelBadge key={label.name} name={label.name} color={label.color} />
              ))}
              <span className="flex items-center gap-1" suppressHydrationWarning>
                <MessageCircle className="h-3.5 w-3.5" />
                {feedback.commentCount}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {formatRelativeDate(feedback.createdAt)}
              </span>
              <span className="hidden sm:inline">by {feedback.authorName}</span>
            </div>
          </CardContent>
        </Card>
      </motion.article>
    );
  }

  return (
    <motion.article variants={itemVariants} aria-label={feedback.title}>
      <div className="group relative">
        <div
          className={cn(
            "relative overflow-hidden rounded-xl border bg-card transition-all duration-200",
            "group-hover:border-primary/30 group-hover:shadow-lg group-hover:shadow-primary/5"
          )}
        >
          <div className="flex">
            <button
              type="button"
              onClick={handleVote}
              disabled={!canVote || isPending}
              aria-label={userVote === 1 ? "Remove vote" : "Upvote"}
              className={cn(
                "relative z-10 flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 border-r py-4 transition-all duration-200",
                canVote && !isOwner && "cursor-pointer hover:bg-primary/5",
                userVote === 1 && "bg-vote-up/10",
                isPending && "opacity-50",
                isOwner && "cursor-not-allowed opacity-60"
              )}
            >
              <motion.div
                animate={userVote === 1 ? { y: [0, -2, 0] } : {}}
                transition={{ duration: 0.2 }}
              >
                <ThumbsUp
                  className={cn(
                    "h-5 w-5 transition-colors",
                    userVote === 1 ? "text-vote-up" : "text-muted-foreground",
                    canVote && !userVote && !isOwner && "group-hover:text-foreground"
                  )}
                />
              </motion.div>
              <AnimatePresence mode="wait">
                <motion.span
                  key={score}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className={cn(
                    "text-base font-semibold tabular-nums",
                    score > 0 ? "text-vote-up" : "text-muted-foreground"
                  )}
                >
                  {score}
                </motion.span>
              </AnimatePresence>
            </button>

            <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-medium leading-snug text-foreground transition-colors group-hover:text-primary line-clamp-2">
                  <Link
                    href={detailHref}
                    onClick={handleDetailNavigate}
                    className="after:absolute after:inset-0"
                  >
                    {feedback.title}
                  </Link>
                </h3>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge
                    status={feedback.status}
                    animate={false}
                    showIcon={false}
                  />
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground line-clamp-2">
                {feedback.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {feedback.platform ? (
                  <Link
                    href={`/platforms/${feedback.platform.slug}`}
                    onClick={(event) => event.stopPropagation()}
                    className="relative z-10 inline-flex"
                  >
                    <Badge variant="outline">{feedback.platform.name}</Badge>
                  </Link>
                ) : null}
                <TypeBadge type={feedback.type} animate={false} showIcon />
                {feedback.labels?.map((label) => (
                  <LabelBadge key={label.name} name={label.name} color={label.color} />
                ))}
                {feedback.type === "SUCCESS" && feedback.successSubtype ? (
                  <SuccessSubtypeBadge
                    subtype={feedback.successSubtype}
                    size="sm"
                    animate={false}
                  />
                ) : null}
                <span className="flex items-center gap-1" suppressHydrationWarning>
                  <MessageCircle className="h-3.5 w-3.5" />
                  {feedback.commentCount}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatRelativeDate(feedback.createdAt)}
                </span>
                <span className="hidden sm:inline">by {feedback.authorName}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
