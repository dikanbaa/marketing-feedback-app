"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowUpDown,
  Calendar,
  Copy,
  MessageSquareText,
  TrendingUp,
  User,
} from "lucide-react";

import type { FeedbackStatus, FeedbackType } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { SuccessSubtypeBadge } from "@/components/feedback/success-subtype-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { type SuccessSubtype } from "@/lib/feedback/success-subtype";

type FeedbackItem = {
  id: string;
  title: string;
  status: FeedbackStatus;
  type: FeedbackType;
  successSubtype: SuccessSubtype | null;
  voteScore: number;
  createdAt: Date;
  platform: { name: string; slug: string };
  author: { name: string | null; email: string | null };
  duplicateOf: { id: string } | null;
};

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.04,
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

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function FeedbackList({ feedback }: { feedback: FeedbackItem[] }) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/10">
            <MessageSquareText className="h-5 w-5 text-chart-2" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Feedback</h1>
        </div>
        <p className="text-muted-foreground">
          Review items, update statuses, and merge duplicates.
        </p>
      </motion.div>

      {/* Stats summary */}
      <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-status-new/10">
              <MessageSquareText className="h-4 w-4 text-status-new" />
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {feedback.filter((f) => f.status === "NEW").length}
              </p>
              <p className="text-xs text-muted-foreground">New items</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-status-progress/10">
              <ArrowUpDown className="h-4 w-4 text-status-progress" />
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {
                  feedback.filter(
                    (f) =>
                      f.status === "IN_PROGRESS" || f.status === "UNDER_REVIEW"
                  ).length
                }
              </p>
              <p className="text-xs text-muted-foreground">In progress</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {feedback.length}
              </p>
              <p className="text-xs text-muted-foreground">Total items</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Feedback list */}
      {feedback.length === 0 ? (
        <motion.div
          variants={itemVariants}
          className="rounded-xl border bg-card p-8 text-center"
        >
          <MessageSquareText className="mx-auto h-10 w-10 text-muted-foreground/40" />
          <p className="mt-4 text-sm text-muted-foreground">
            No feedback items yet.
          </p>
        </motion.div>
      ) : (
        <motion.div variants={containerVariants} className="space-y-3">
          {feedback.map((f) => (
            <motion.div key={f.id} variants={itemVariants}>
              <Link href={`/admin/feedback/${f.id}`} className="group block">
                <div className="relative overflow-hidden rounded-xl border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                  {/* Hover gradient */}
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                  <div className="relative z-10">
                    {/* Top row: title and vote score */}
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="line-clamp-2 text-base font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary">
                        {f.title}
                      </h3>
                      <div className="flex h-8 min-w-[3rem] items-center justify-center gap-1 rounded-lg bg-secondary px-2 text-sm font-medium tabular-nums">
                        <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{f.voteScore}</span>
                      </div>
                    </div>

                    {/* Badges row */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <StatusBadge status={f.status} animate={false} />
                      <TypeBadge type={f.type} animate={false} />
                      {f.type === "SUCCESS" && f.successSubtype ? (
                        <SuccessSubtypeBadge
                          subtype={f.successSubtype}
                          size="sm"
                          animate={false}
                        />
                      ) : null}
                      {f.duplicateOf && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                          <Copy className="h-3 w-3" />
                          Duplicate
                        </span>
                      )}
                    </div>

                    {/* Meta row */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground/80">
                        {f.platform.name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3 w-3" />
                        {f.author.name ?? f.author.email ?? "Unknown"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3 w-3" />
                        {formatRelativeTime(new Date(f.createdAt))}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
