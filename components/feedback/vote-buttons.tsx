"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { ThumbsUp } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { hydrateVotes, selectVoteEntry, toggleVote } from "@/lib/store/slices/votes-slice";

export function VoteButtons(props: {
  feedbackId: string;
  initialScore: number;
  initialUserVote: 1 | null;
  canVote: boolean;
  isOwner: boolean;
}) {
  const { feedbackId, initialScore, initialUserVote, canVote, isOwner } = props;

  const dispatch = useAppDispatch();
  const voteEntry = useAppSelector((state) => selectVoteEntry(state, feedbackId));

  const score = voteEntry?.score ?? Math.max(0, initialScore);
  const userVote = voteEntry?.userVote ?? initialUserVote;
  const isPending = voteEntry?.isPending ?? false;

  React.useEffect(() => {
    dispatch(
      hydrateVotes([
        {
          feedbackId,
          score: Math.max(0, initialScore),
          userVote: initialUserVote,
        },
      ]),
    );
  }, [dispatch, feedbackId, initialScore, initialUserVote]);

  function onToggleLike() {
    if (isOwner) {
      toast.info("You can't upvote your own feedback.");
      return;
    }
    dispatch(toggleVote({ feedbackId, canVote }));
  }

  const isButtonDisabled = !canVote || isPending;

  return (
    <div className="flex items-center gap-2">
      <motion.div whileTap={{ scale: 0.9 }}>
        <Button
          type="button"
          variant={userVote === 1 ? "default" : "secondary"}
          size="icon-sm"
          disabled={isButtonDisabled}
          onClick={onToggleLike}
          aria-label="Like"
          aria-disabled={isOwner || isButtonDisabled}
          className={cn(
            "relative overflow-hidden transition-all duration-200",
            userVote === 1 && "bg-vote-up text-white hover:bg-vote-up/90",
            !canVote && "opacity-50",
            isOwner && "cursor-not-allowed opacity-60"
          )}
        >
          <motion.div
            animate={
              userVote === 1
                ? { y: [0, -3, 0], transition: { duration: 0.3 } }
                : {}
            }
          >
            <ThumbsUp className="h-4 w-4" />
          </motion.div>
          <AnimatePresence>
            {userVote === 1 && (
              <motion.span
                initial={{ scale: 0, opacity: 0.5 }}
                animate={{ scale: 2, opacity: 0 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 rounded-md bg-background"
              />
            )}
          </AnimatePresence>
        </Button>
      </motion.div>

      <div className="relative w-10 text-center" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={score}
            initial={{
              opacity: 0,
              y: 10,
              scale: 0.8,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: -10,
              scale: 0.8,
            }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className={cn(
              "inline-block text-sm font-semibold tabular-nums",
              score > 0 ? "text-vote-up" : "text-muted-foreground"
            )}
          >
            {score}
          </motion.span>
        </AnimatePresence>
        <span className="sr-only">{score === 1 ? "1 vote" : `${score} votes`}</span>
      </div>
    </div>
  );
}
