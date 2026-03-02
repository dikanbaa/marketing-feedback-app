"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Globe, FileEdit, Loader2, Archive } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  publishRelease,
  unpublishRelease,
} from "@/app/admin/roadmap/actions";

/* ─── Types ─────────────────────────────────────────────────── */

type ReleaseVisibilityToggleProps = {
  releaseId: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
};

/* ─── Constants ─────────────────────────────────────────────── */

const STATUS_CONFIG = {
  DRAFT: {
    icon: FileEdit,
    label: "Draft",
    cssVar: "--roadmap-draft",
  },
  PUBLISHED: {
    icon: Globe,
    label: "Published",
    cssVar: "--roadmap-published",
  },
  ARCHIVED: {
    icon: Archive,
    label: "Archived",
    cssVar: "--roadmap-archived",
  },
} as const;

const ICON_TRANSITION = {
  type: "spring" as const,
  stiffness: 500,
  damping: 25,
};

/* ─── Component ─────────────────────────────────────────────── */

export function ReleaseVisibilityToggle({
  releaseId,
  status,
}: ReleaseVisibilityToggleProps) {
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);

  const config = STATUS_CONFIG[status];
  const isDraft = status === "DRAFT";
  const isPublished = status === "PUBLISHED";
  const isArchived = status === "ARCHIVED";

  async function handlePublish() {
    setIsPending(true);
    try {
      await publishRelease(releaseId);
      toast.success("Release published");
      setIsConfirmOpen(false);
    } catch {
      toast.error("Failed to publish release");
    } finally {
      setIsPending(false);
    }
  }

  async function handleUnpublish() {
    setIsPending(true);
    try {
      await unpublishRelease(releaseId);
      toast.success("Release moved to draft");
    } catch {
      toast.error("Failed to unpublish release");
    } finally {
      setIsPending(false);
    }
  }

  function handleToggle() {
    if (isDraft) {
      setIsConfirmOpen(true);
    } else if (isPublished) {
      handleUnpublish();
    }
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={handleToggle}
        disabled={isPending || isArchived}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium",
          "transition-all duration-200",
          "disabled:pointer-events-none disabled:opacity-50"
        )}
        style={{
          borderColor: `oklch(from var(${config.cssVar}) l c h / 0.3)`,
          backgroundColor: `oklch(from var(${config.cssVar}) l c h / 0.1)`,
          color: `var(${config.cssVar})`,
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isPending ? (
            <motion.span
              key="loading"
              initial={{ opacity: 0, rotate: -90 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: 90 }}
              transition={ICON_TRANSITION}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </motion.span>
          ) : (
            <motion.span
              key={status}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={ICON_TRANSITION}
            >
              <config.icon className="h-3.5 w-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
        {config.label}
      </motion.button>

      {/* ── Publish confirmation dialog ── */}
      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish release?</DialogTitle>
            <DialogDescription>
              Publishing will set eligible feedback to{" "}
              <span className="font-semibold text-foreground">PLANNED</span>{" "}
              status. Continue?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsConfirmOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handlePublish}
              disabled={isPending}
              className="gap-1.5"
              style={{
                backgroundColor: "var(--roadmap-published)",
              }}
            >
              {isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <Globe className="h-3.5 w-3.5" />
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
