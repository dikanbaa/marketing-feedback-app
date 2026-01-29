"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { ThumbsUp, MessageCircle, Clock } from "lucide-react";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { Badge } from "@/components/ui/badge";
import { SUCCESS_SUBTYPE_LABELS, type SuccessSubtype } from "@/lib/feedback/success-subtype";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { hydrateVotes, selectVoteEntry, toggleVote } from "@/lib/store/slices/votes-slice";

type FeedbackItem = {
  id: string;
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
}: {
  items: FeedbackItem[];
  canVote: boolean;
}) {
  const dispatch = useAppDispatch();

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
      initial="hidden"
      animate="visible"
      className="space-y-2"
    >
      {items.map((feedback) => (
        <FeedbackCard
          key={feedback.id}
          feedback={feedback}
          canVote={canVote}
        />
      ))}
    </motion.div>
  );
}

function FeedbackCard({
  feedback,
  canVote,
}: {
  feedback: FeedbackItem;
  canVote: boolean;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const voteEntry = useAppSelector((state) => selectVoteEntry(state, feedback.id));
  const score = voteEntry?.score ?? Math.max(0, feedback.voteScore);
  const userVote = voteEntry?.userVote ?? feedback.userVote;
  const isPending = voteEntry?.isPending ?? false;
  const [isHovered, setIsHovered] = React.useState(false);

  function handleVote(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!canVote || isPending) return;
    dispatch(toggleVote({ feedbackId: feedback.id, canVote }));
  }

  function handleCardClick() {
    router.push(`/feedback/${feedback.id}`);
  }

  return (
    <motion.div variants={itemVariants}>
      <div
        onClick={handleCardClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group relative cursor-pointer"
      >
        <div
          className={cn(
            "relative overflow-hidden rounded-xl border bg-card transition-all duration-200",
            isHovered && "border-primary/30 shadow-lg shadow-primary/5"
          )}
        >
          <div className="flex">
            <div
              onClick={handleVote}
              className={cn(
                "flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 border-r py-4 transition-all duration-200",
                canVote && "cursor-pointer hover:bg-primary/5",
                userVote === 1 && "bg-vote-up/10",
                isPending && "opacity-50"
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
                    canVote && !userVote && "group-hover:text-foreground"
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
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-medium leading-snug text-foreground transition-colors group-hover:text-primary line-clamp-2">
                  {feedback.title}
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
                <TypeBadge type={feedback.type} animate={false} showIcon />
                {feedback.type === "SUCCESS" && feedback.successSubtype ? (
                  <Badge variant="secondary" className="text-xs">
                    {SUCCESS_SUBTYPE_LABELS[feedback.successSubtype]}
                  </Badge>
                ) : null}
                <span className="flex items-center gap-1">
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
    </motion.div>
  );
}
