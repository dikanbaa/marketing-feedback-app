"use client";

import * as React from "react";
import { motion } from "motion/react";
import Link from "next/link";
import {
  ChevronUp,
  ExternalLink,
  Github,
  GripVertical,
  Sparkles,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { LabelBadge } from "@/components/feedback/label-badge";
import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import type { RoadmapItemWithFeedback } from "@/lib/roadmap/types";

import { VisibilityIndicator } from "./visibility-indicator";

/* ─── Constants ────────────────────────────────────────────── */

const HOVER_SPRING = { type: "spring", stiffness: 300, damping: 25 } as const;

const ACCENT_COLORS: Record<string, string> = {
  FEEDBACK: "var(--primary)",
  CUSTOM: "var(--roadmap-custom-accent)",
  GITHUB_ISSUE: "var(--roadmap-github-accent)",
};

/* ─── Sub-components ───────────────────────────────────────── */

function VoteCount({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
      <ChevronUp className="h-3 w-3" />
      {score}
    </div>
  );
}

/* ── Feedback variant ── */

function FeedbackContent({ item }: { item: RoadmapItemWithFeedback }) {
  const feedback = item.feedback;
  if (!feedback) return null;

  return (
    <Link
      href={`/feedback/${feedback.id}`}
      className="group/link block space-y-2"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors group-hover/link:text-primary">
          {feedback.title}
        </h3>
        <VoteCount score={feedback.voteScore} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <TypeBadge type={feedback.type} showIcon animate={false} />
        <StatusBadge status={feedback.status} showIcon animate={false} />
      </div>

      {feedback.feedbackLabels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {feedback.feedbackLabels.slice(0, 3).map((fl) => (
            <LabelBadge
              key={fl.id}
              name={fl.label.name}
              color={fl.label.color}
            />
          ))}
          {feedback.feedbackLabels.length > 3 && (
            <Badge
              variant="outline"
              className="px-1.5 py-0 text-[10px] text-muted-foreground"
            >
              +{feedback.feedbackLabels.length - 3}
            </Badge>
          )}
        </div>
      )}
    </Link>
  );
}

/* ── Custom variant ── */

function CustomContent({ item }: { item: RoadmapItemWithFeedback }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Sparkles
          className="h-3.5 w-3.5 shrink-0"
          style={{ color: "var(--roadmap-custom-accent)" }}
        />
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {item.title ?? "Untitled"}
        </h3>
      </div>
      {item.description && (
        <p className="line-clamp-2 pl-5 text-xs leading-relaxed text-muted-foreground">
          {item.description}
        </p>
      )}
    </div>
  );
}

/* ── GitHub Issue variant ── */

function GithubIssueContent({ item }: { item: RoadmapItemWithFeedback }) {
  const isOpen = item.githubIssueState === "open";

  const body = (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Github
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: "var(--roadmap-github-accent)" }}
          />
          <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors group-hover/gh:text-[var(--roadmap-github-accent)]">
            {item.title ?? "Untitled issue"}
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {item.githubIssueNumber != null && (
            <Badge
              variant="outline"
              className="gap-1 px-1.5 py-0 font-mono text-[10px]"
              style={{
                borderColor:
                  "oklch(from var(--roadmap-github-accent) l c h / 0.2)",
                backgroundColor:
                  "oklch(from var(--roadmap-github-accent) l c h / 0.1)",
                color: "var(--roadmap-github-accent)",
              }}
            >
              #{item.githubIssueNumber}
            </Badge>
          )}
          {item.githubIssueUrl && (
            <ExternalLink className="h-3 w-3 text-muted-foreground" />
          )}
        </div>
      </div>

      {item.githubIssueState && (
        <div className="flex items-center gap-1.5 pl-5">
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              isOpen ? "bg-emerald-500" : "bg-purple-500"
            )}
          />
          <span
            className={cn(
              "text-[11px] font-medium",
              isOpen
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-purple-600 dark:text-purple-400"
            )}
          >
            {isOpen ? "Open" : "Closed"}
          </span>
        </div>
      )}
    </div>
  );

  if (item.githubIssueUrl) {
    return (
      <a
        href={item.githubIssueUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group/gh block"
      >
        {body}
      </a>
    );
  }

  return body;
}

/* ─── Main Card ────────────────────────────────────────────── */

type RoadmapItemCardProps = {
  item: RoadmapItemWithFeedback;
  isAdmin: boolean;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  onRemove?: () => void;
  onToggleVisibility?: (isVisible: boolean) => void;
};

export function RoadmapItemCard({
  item,
  isAdmin,
  dragHandleProps,
  onRemove,
  onToggleVisibility,
}: RoadmapItemCardProps) {
  return (
    <motion.div
      layout
      layoutId={`roadmap-item-${item.id}`}
      whileHover={{
        scale: 1.02,
        boxShadow:
          "0 8px 30px -4px oklch(0 0 0 / 0.12), 0 2px 8px -2px oklch(0 0 0 / 0.06)",
      }}
      transition={HOVER_SPRING}
      className={cn(
        "group relative rounded-lg border border-l-[3px] p-3 shadow-sm will-change-transform",
        !item.isVisible && isAdmin && "opacity-60"
      )}
      style={{
        backgroundColor: "var(--roadmap-glass-bg)",
        borderColor: "var(--roadmap-glass-border)",
        borderLeftColor: ACCENT_COLORS[item.type],
        backdropFilter: "blur(12px)",
      }}
    >
      <div className="flex gap-2">
        {/* Drag handle — only in admin mode when DnD is wired */}
        {isAdmin && dragHandleProps && (
          <div
            {...dragHandleProps}
            className="flex shrink-0 cursor-grab items-center text-muted-foreground/40 transition-colors hover:text-muted-foreground active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </div>
        )}

        {/* Polymorphic content by item type */}
        <div className="min-w-0 flex-1">
          {item.type === "FEEDBACK" && <FeedbackContent item={item} />}
          {item.type === "CUSTOM" && <CustomContent item={item} />}
          {item.type === "GITHUB_ISSUE" && (
            <GithubIssueContent item={item} />
          )}
        </div>

        {/* Admin controls — revealed on hover */}
        {isAdmin && (onToggleVisibility || onRemove) && (
          <div className="flex shrink-0 flex-col items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {onToggleVisibility && (
              <VisibilityIndicator
                isVisible={item.isVisible}
                onToggle={() => onToggleVisibility(!item.isVisible)}
              />
            )}
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="rounded p-0.5 text-muted-foreground/50 transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
