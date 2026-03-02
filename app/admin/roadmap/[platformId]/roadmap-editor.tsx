"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Plus } from "lucide-react";

import type { RoadmapReleaseWithItems } from "@/lib/roadmap/types";
import { ReleaseColumn } from "@/components/roadmap/release-column";
import { RoadmapItemCard } from "@/components/roadmap/roadmap-item-card";
import { CreateReleaseDialog } from "@/components/roadmap/create-release-dialog";
import { EditReleaseDialog } from "@/components/roadmap/edit-release-dialog";
import { AddItemPopover } from "@/components/roadmap/add-item-popover";

/* -------------------------------------------------------------------------- */
/*  Props                                                                      */
/* -------------------------------------------------------------------------- */

interface RoadmapEditorProps {
  platformId: string;
  platformName: string;
  releases: RoadmapReleaseWithItems[];
  onRemoveItem: (itemId: string) => Promise<void>;
  onToggleItemVisibility: (itemId: string) => Promise<void>;
}

/* -------------------------------------------------------------------------- */
/*  Animation variants                                                         */
/* -------------------------------------------------------------------------- */

const CONTAINER_VARIANTS = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.06 },
  },
} as const;

const COLUMN_WRAPPER_VARIANTS = {
  hidden: { opacity: 0, x: 24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.4,
      ease: [0.25, 0.4, 0.25, 1] as const,
    },
  },
} as const;

const NEW_RELEASE_VARIANTS = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.4,
      ease: [0.25, 0.4, 0.25, 1] as const,
    },
  },
} as const;

/* -------------------------------------------------------------------------- */
/*  RoadmapEditor                                                              */
/* -------------------------------------------------------------------------- */

export function RoadmapEditor({
  platformId,
  platformName,
  releases,
  onRemoveItem,
  onToggleItemVisibility,
}: RoadmapEditorProps) {
  /* ── Dialog / popover state ── */
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editRelease, setEditRelease] =
    React.useState<RoadmapReleaseWithItems | null>(null);
  const [addItemReleaseId, setAddItemReleaseId] = React.useState<string | null>(
    null
  );

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* Horizontal scroll rail with snap                                    */}
      {/* ------------------------------------------------------------------ */}
      <div className="relative -mx-4 sm:-mx-6">
        <motion.div
          role="region"
          aria-label={`${platformName} roadmap releases`}
          className="flex gap-4 overflow-x-auto px-4 pb-6 pt-1 sm:px-6"
          style={{
            scrollSnapType: "x mandatory",
            WebkitOverflowScrolling: "touch",
          }}
          variants={CONTAINER_VARIANTS}
          initial="hidden"
          animate="visible"
        >
          {/* ── Release columns ── */}
          {releases.map((release, index) => (
            <motion.div
              key={release.id}
              className="relative shrink-0"
              style={{ scrollSnapAlign: "start" }}
              variants={COLUMN_WRAPPER_VARIANTS}
            >
              <ReleaseColumn
                release={release}
                depthIndex={index}
                isAdmin
                onAddItem={() => setAddItemReleaseId(release.id)}
                onEditRelease={() => setEditRelease(release)}
              >
                {release.items.map((item) => (
                  <RoadmapItemCard
                    key={item.id}
                    item={item}
                    isAdmin
                    onRemove={() => onRemoveItem(item.id)}
                    onToggleVisibility={() =>
                      onToggleItemVisibility(item.id)
                    }
                  />
                ))}
              </ReleaseColumn>

              {/* Anchor for add-item popover — sits below column */}
              <AddItemPopover
                releaseId={release.id}
                platformId={platformId}
                open={addItemReleaseId === release.id}
                onOpenChange={(open) => {
                  if (!open) setAddItemReleaseId(null);
                }}
              >
                <div className="h-0 w-80" aria-hidden="true" />
              </AddItemPopover>
            </motion.div>
          ))}

          {/* ── "+New Release" card ── */}
          <motion.div
            className="shrink-0"
            style={{ scrollSnapAlign: "start" }}
            variants={NEW_RELEASE_VARIANTS}
          >
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="group flex h-full min-h-[20rem] w-80 min-w-80 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50/50 transition-all hover:border-zinc-300 hover:bg-zinc-100/50 dark:border-zinc-800 dark:bg-zinc-900/30 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/50"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 transition-colors group-hover:bg-primary/10 dark:bg-zinc-800 dark:group-hover:bg-primary/20">
                <Plus className="h-5 w-5 text-zinc-400 transition-colors group-hover:text-primary dark:text-zinc-500" />
              </div>
              <span className="text-sm font-medium text-zinc-500 transition-colors group-hover:text-foreground dark:text-zinc-400">
                New Release
              </span>
            </button>
          </motion.div>
        </motion.div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Dialogs                                                             */}
      {/* ------------------------------------------------------------------ */}
      <CreateReleaseDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        platformId={platformId}
      />

      {editRelease && (
        <EditReleaseDialog
          release={editRelease}
          open
          onOpenChange={(open) => {
            if (!open) setEditRelease(null);
          }}
          platformId={platformId}
        />
      )}
    </>
  );
}
