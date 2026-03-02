"use client";

import * as React from "react";
import { motion } from "motion/react";
import { GripVertical, Pencil, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { getReleaseProgress } from "@/lib/roadmap/utils";
import type { RoadmapReleaseWithItems } from "@/lib/roadmap/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/* -------------------------------------------------------------------------- */
/*  Depth-based opacity                                                        */
/* -------------------------------------------------------------------------- */

function getDepthOpacity(depthIndex: number): string {
  if (depthIndex === 0) return "1";
  if (depthIndex === 1) return "var(--roadmap-future-opacity-1)";
  if (depthIndex === 2) return "var(--roadmap-future-opacity-2)";
  return "var(--roadmap-future-opacity-3)";
}

/* -------------------------------------------------------------------------- */
/*  Progress bar                                                               */
/* -------------------------------------------------------------------------- */

function ProgressBar({
  total,
  completed,
  percentage,
}: {
  total: number;
  completed: number;
  percentage: number;
}) {
  if (total === 0) return null;

  return (
    <div className="px-3 pb-3">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-medium text-muted-foreground/70 tracking-wide uppercase">
          Progress
        </span>
        <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
          {completed}/{total}
        </span>
      </div>
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/50">
        <motion.div
          className={cn(
            "absolute inset-y-0 left-0 rounded-full",
            percentage === 100
              ? "bg-[var(--roadmap-published)]"
              : "bg-primary/80"
          )}
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{
            duration: 0.8,
            delay: 0.3,
            ease: [0.25, 0.4, 0.25, 1],
          }}
        />
        {/* Shine sweep on load */}
        <motion.div
          className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/30 to-transparent"
          initial={{ left: "-2rem" }}
          animate={{ left: "calc(100% + 2rem)" }}
          transition={{
            duration: 0.6,
            delay: 1.0,
            ease: "easeInOut",
          }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ReleaseColumn                                                              */
/* -------------------------------------------------------------------------- */

export interface ReleaseColumnProps {
  release: RoadmapReleaseWithItems;
  depthIndex: number;
  isAdmin: boolean;
  dragHandleProps?: Record<string, unknown>;
  onAddItem?: () => void;
  onEditRelease?: () => void;
  children?: React.ReactNode;
}

export function ReleaseColumn({
  release,
  depthIndex,
  isAdmin,
  dragHandleProps,
  onAddItem,
  onEditRelease,
  children,
}: ReleaseColumnProps) {
  const progress = getReleaseProgress(release);
  const isActive = depthIndex === 0;
  const itemCount = release.items.length;

  const formattedDate = release.targetDate
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        year: "numeric",
      }).format(new Date(release.targetDate))
    : null;

  return (
    <motion.div
      layout
      className={cn(
        "flex h-full min-w-80 w-80 flex-col rounded-xl border",
        "bg-card/50 backdrop-blur-sm",
        "transition-shadow duration-300",
        isActive && "animate-[glow-pulse_4s_ease-in-out_infinite]"
      )}
      style={{
        opacity: getDepthOpacity(depthIndex),
      }}
      initial={{ opacity: 0, y: 16 }}
      animate={{
        opacity: Number(getDepthOpacity(depthIndex)),
        y: 0,
      }}
      transition={{
        duration: 0.4,
        delay: depthIndex * 0.08,
        ease: [0.25, 0.4, 0.25, 1],
      }}
    >
      {/* ------------------------------------------------------------------ */}
      {/* Header — frosted glass                                              */}
      {/* ------------------------------------------------------------------ */}
      <div
        className={cn(
          "relative flex items-start gap-2 rounded-t-xl border-b px-3 py-3",
          "backdrop-blur-xl",
          "bg-[var(--roadmap-glass-bg)]",
          "border-[var(--roadmap-glass-border)]"
        )}
      >
        {/* Drag grip — admin only */}
        {isAdmin && dragHandleProps && (
          <button
            type="button"
            className={cn(
              "mt-0.5 flex-none cursor-grab touch-none rounded p-0.5",
              "text-muted-foreground/50 hover:text-muted-foreground",
              "transition-colors duration-150"
            )}
            {...dragHandleProps}
          >
            <GripVertical className="size-4" />
          </button>
        )}

        {/* Title + meta */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-lg font-semibold leading-tight">
              {release.name}
            </h3>

            {/* Item count badge */}
            <Badge
              variant="secondary"
              className="shrink-0 text-[10px] tabular-nums"
            >
              {itemCount}
            </Badge>

            {/* Draft indicator — admin only */}
            {isAdmin && release.status === "DRAFT" && (
              <Badge
                variant="outline"
                className="shrink-0 border-[var(--roadmap-draft)]/40 text-[var(--roadmap-draft)] text-[10px]"
              >
                Draft
              </Badge>
            )}
          </div>

          {/* Target date */}
          {formattedDate && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {formattedDate}
            </p>
          )}
        </div>

        {/* Edit button — admin only */}
        {isAdmin && onEditRelease && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="flex-none text-muted-foreground/60 hover:text-foreground"
            onClick={onEditRelease}
          >
            <Pencil className="size-3.5" />
            <span className="sr-only">Edit release</span>
          </Button>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Body — scrollable item cards                                         */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {children ? (
          <div className="flex flex-col gap-2">{children}</div>
        ) : (
          <div className="flex h-24 items-center justify-center">
            <p className="text-sm text-muted-foreground/50 italic">
              No items yet
            </p>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Footer — admin add-item button                                       */}
      {/* ------------------------------------------------------------------ */}
      {isAdmin && onAddItem && (
        <div className="border-t border-[var(--roadmap-glass-border)] px-3 py-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-1.5 text-muted-foreground/70 hover:text-foreground"
            onClick={onAddItem}
          >
            <Plus className="size-3.5" />
            Add item
          </Button>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Progress bar                                                         */}
      {/* ------------------------------------------------------------------ */}
      <ProgressBar
        total={progress.total}
        completed={progress.completed}
        percentage={progress.percentage}
      />
    </motion.div>
  );
}
