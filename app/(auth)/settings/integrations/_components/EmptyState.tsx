"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, KeyRound, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

type EmptyStateProps =
  | { onGenerate: () => void; generateHref?: never }
  | { onGenerate?: never; generateHref: string };

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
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
      stiffness: 320,
      damping: 28,
    },
  },
};

export function EmptyState(props: EmptyStateProps) {
  return (
    <motion.div
      data-slot="integrations-empty"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative overflow-hidden rounded-2xl border border-border/70 bg-card px-6 py-16 text-center sm:py-20"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(circle_at_50%_0%,oklch(from_var(--primary)_l_c_h/0.18),transparent_60%)]"
      />

      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <motion.div
          variants={itemVariants}
          className="relative flex size-16 items-center justify-center rounded-2xl border border-border/70 bg-primary/10 shadow-sm shadow-primary/10"
        >
          <KeyRound className="size-7 text-primary" aria-hidden />
          <span
            aria-hidden
            className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border border-border/60 bg-background"
          >
            <Sparkles className="size-3 text-primary" />
          </span>
        </motion.div>

        <motion.h2
          variants={itemVariants}
          className="text-balance text-2xl font-semibold tracking-tight"
        >
          Connect Feedback Center to your AI assistant
        </motion.h2>

        <motion.p
          variants={itemVariants}
          className="text-pretty text-muted-foreground"
        >
          Generate a Personal Access Token and use Feedback Center from Claude Desktop,
          Cursor, or Claude Code. Search feedback, vote on ideas, and submit
          bugs — all from your AI.
        </motion.p>

        <motion.div
          variants={itemVariants}
          className="flex flex-col items-center gap-2 pt-1"
        >
          <Button asChild={!!props.generateHref} size="lg" onClick={props.onGenerate} data-testid="integrations-empty-generate">
            {props.generateHref ? (
              <Link href={props.generateHref}>
                Generate Your First Token
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : (
              <>
                Generate Your First Token
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
          <Link
            href="https://modelcontextprotocol.io/introduction"
            target="_blank"
            rel="noreferrer noopener"
            className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            What&rsquo;s MCP?
          </Link>
        </motion.div>
      </div>
    </motion.div>
  );
}
