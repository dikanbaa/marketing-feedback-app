"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { ThumbsUp } from "lucide-react";

import { voteOnFeedback } from "@/app/actions/vote";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function VoteButtons(props: {
  feedbackId: string;
  initialScore: number;
  initialUserVote: 1 | null;
  canVote: boolean;
}) {
  const { feedbackId, initialScore, initialUserVote, canVote } = props;

  const [isPending, startTransition] = React.useTransition();
  const [score, setScore] = React.useState(Math.max(0, initialScore));
  const [userVote, setUserVote] = React.useState<1 | null>(initialUserVote);

  function onToggleLike() {
    if (!canVote) return;

    if (userVote === 1) {
      setUserVote(null);
      setScore((s) => Math.max(0, s - 1));
    } else {
      setUserVote(1);
      setScore((s) => s + 1);
    }

    startTransition(async () => {
      try {
        const res = await voteOnFeedback({ feedbackId });
        setScore(Math.max(0, res.voteScore));
        setUserVote(res.userVote);
      } catch {
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <motion.div whileTap={{ scale: 0.9 }}>
        <Button
          type="button"
          variant={userVote === 1 ? "default" : "secondary"}
          size="icon-sm"
          disabled={!canVote || isPending}
          onClick={onToggleLike}
          aria-label="Like"
          className={cn(
            "relative overflow-hidden transition-all duration-200",
            userVote === 1 && "bg-vote-up text-white hover:bg-vote-up/90",
            !canVote && "opacity-50"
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
                className="absolute inset-0 rounded-md bg-white"
              />
            )}
          </AnimatePresence>
        </Button>
      </motion.div>

      <div className="relative w-10 text-center">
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
      </div>
    </div>
  );
}
