"use client";

import * as React from "react";
import { motion, AnimatePresence, useSpring, useTransform } from "motion/react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { voteOnFeedback } from "@/app/actions/vote";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function VoteButtons(props: {
  feedbackId: string;
  initialScore: number;
  initialUserVote: 1 | -1 | null;
  canVote: boolean;
}) {
  const { feedbackId, initialScore, initialUserVote, canVote } = props;

  const [isPending, startTransition] = React.useTransition();
  const [score, setScore] = React.useState(initialScore);
  const [userVote, setUserVote] = React.useState<1 | -1 | null>(initialUserVote);
  const [lastChange, setLastChange] = React.useState<"up" | "down" | null>(null);

  const springScore = useSpring(score, { stiffness: 200, damping: 20 });
  const displayScore = useTransform(springScore, (value) => Math.round(value));

  React.useEffect(() => {
    springScore.set(score);
  }, [score, springScore]);

  function onVote(value: 1 | -1) {
    if (!canVote) return;

    setLastChange(value === 1 ? "up" : "down");

    if (userVote === value) {
      setUserVote(null);
      setScore((s) => s - value);
    } else if (userVote === null) {
      setUserVote(value);
      setScore((s) => s + value);
    } else {
      const prev = userVote;
      setUserVote(value);
      setScore((s) => s + (value - prev));
    }

    startTransition(async () => {
      try {
        const res = await voteOnFeedback({ feedbackId, value });
        setScore(res.voteScore);
        setUserVote(res.userVote);
      } catch {
      }
    });
  }

  return (
    <div className="flex items-center gap-1">
      <motion.div whileTap={{ scale: 0.9 }}>
        <Button
          type="button"
          variant={userVote === 1 ? "default" : "secondary"}
          size="icon-sm"
          disabled={!canVote || isPending}
          onClick={() => onVote(1)}
          aria-label="Upvote"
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
            <ChevronUp className="h-4 w-4" />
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
              y: lastChange === "up" ? 10 : -10,
              scale: 0.8,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: lastChange === "up" ? -10 : 10,
              scale: 0.8,
            }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className={cn(
              "inline-block text-sm font-semibold tabular-nums",
              score > 0 && "text-vote-up",
              score < 0 && "text-vote-down",
              score === 0 && "text-muted-foreground"
            )}
          >
            {score > 0 ? `+${score}` : score}
          </motion.span>
        </AnimatePresence>
      </div>

      <motion.div whileTap={{ scale: 0.9 }}>
        <Button
          type="button"
          variant={userVote === -1 ? "default" : "secondary"}
          size="icon-sm"
          disabled={!canVote || isPending}
          onClick={() => onVote(-1)}
          aria-label="Downvote"
          className={cn(
            "relative overflow-hidden transition-all duration-200",
            userVote === -1 && "bg-vote-down text-white hover:bg-vote-down/90",
            !canVote && "opacity-50"
          )}
        >
          <motion.div
            animate={
              userVote === -1
                ? { y: [0, 3, 0], transition: { duration: 0.3 } }
                : {}
            }
          >
            <ChevronDown className="h-4 w-4" />
          </motion.div>
          <AnimatePresence>
            {userVote === -1 && (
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
    </div>
  );
}
