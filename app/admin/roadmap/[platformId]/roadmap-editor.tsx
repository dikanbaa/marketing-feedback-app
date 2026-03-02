"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";

import type {
  RoadmapReleaseWithItems,
  RoadmapItemWithFeedback,
} from "@/lib/roadmap/types";
import { ReleaseColumn } from "@/components/roadmap/release-column";
import { RoadmapItemCard } from "@/components/roadmap/roadmap-item-card";
import { CreateReleaseDialog } from "@/components/roadmap/create-release-dialog";
import { EditReleaseDialog } from "@/components/roadmap/edit-release-dialog";
import { AddItemPopover } from "@/components/roadmap/add-item-popover";
import {
  reorderItems,
  moveItemToRelease,
  reorderReleases,
} from "@/app/admin/roadmap/actions";

/*
 * createServerAction infers empty Args for schema-validated handlers. The actual
 * runtime functions accept the schema input as their first argument. We re-type
 * the actions so call-sites stay fully typed without `as any`.
 */
const reorderItemsAction = reorderItems as unknown as (
  input: { roadmapReleaseId: string; itemIds: string[] }
) => Promise<void>;

const moveItemAction = moveItemToRelease as unknown as (
  input: { itemId: string; targetReleaseId: string }
) => Promise<void>;

/* -------------------------------------------------------------------------- */
/*  DnD ID helpers                                                             */
/* -------------------------------------------------------------------------- */

const RELEASE_PREFIX = "release:";
const ITEM_PREFIX = "item:";

function toReleaseDndId(id: string): string {
  return `${RELEASE_PREFIX}${id}`;
}

function toItemDndId(id: string): string {
  return `${ITEM_PREFIX}${id}`;
}

function parseDndId(
  dndId: UniqueIdentifier
): { type: "release" | "item"; id: string } | null {
  const str = String(dndId);
  if (str.startsWith(RELEASE_PREFIX))
    return { type: "release", id: str.slice(RELEASE_PREFIX.length) };
  if (str.startsWith(ITEM_PREFIX))
    return { type: "item", id: str.slice(ITEM_PREFIX.length) };
  return null;
}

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
/*  SortableItemCard — wraps RoadmapItemCard with useSortable                  */
/* -------------------------------------------------------------------------- */

function SortableItemCard({
  item,
  onRemove,
  onToggleVisibility,
}: {
  item: RoadmapItemWithFeedback;
  onRemove: () => void;
  onToggleVisibility: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: toItemDndId(item.id) });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : undefined,
    position: "relative" as const,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <RoadmapItemCard
        item={item}
        isAdmin
        dragHandleProps={listeners}
        onRemove={onRemove}
        onToggleVisibility={() => onToggleVisibility()}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  SortableReleaseColumn — wraps ReleaseColumn with useSortable               */
/* -------------------------------------------------------------------------- */

function SortableReleaseColumn({
  release,
  items,
  depthIndex,
  platformId,
  addItemReleaseId,
  setAddItemReleaseId,
  setEditRelease,
  onRemoveItem,
  onToggleItemVisibility,
}: {
  release: RoadmapReleaseWithItems;
  items: RoadmapItemWithFeedback[];
  depthIndex: number;
  platformId: string;
  addItemReleaseId: string | null;
  setAddItemReleaseId: (id: string | null) => void;
  setEditRelease: (release: RoadmapReleaseWithItems | null) => void;
  onRemoveItem: (itemId: string) => Promise<void>;
  onToggleItemVisibility: (itemId: string) => Promise<void>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: toReleaseDndId(release.id) });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
    scrollSnapAlign: "start" as const,
  };

  const itemDndIds = items.map((item) => toItemDndId(item.id));

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative shrink-0"
      {...attributes}
    >
      <ReleaseColumn
        release={{ ...release, items }}
        depthIndex={depthIndex}
        isAdmin
        dragHandleProps={listeners}
        onAddItem={() => setAddItemReleaseId(release.id)}
        onEditRelease={() => setEditRelease(release)}
      >
        <SortableContext
          items={itemDndIds}
          strategy={verticalListSortingStrategy}
        >
          {items.map((item) => (
            <SortableItemCard
              key={item.id}
              item={item}
              onRemove={() => onRemoveItem(item.id)}
              onToggleVisibility={() => onToggleItemVisibility(item.id)}
            />
          ))}
        </SortableContext>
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
    </div>
  );
}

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

  /* ── DnD state ── */
  const [localReleases, setLocalReleases] =
    React.useState<RoadmapReleaseWithItems[]>(releases);
  const [activeId, setActiveId] = React.useState<UniqueIdentifier | null>(null);
  const dragSnapshot = React.useRef<RoadmapReleaseWithItems[] | null>(null);

  // Sync with server data when releases prop changes
  React.useEffect(() => {
    setLocalReleases(releases);
  }, [releases]);

  /* ── Sensors ── */
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  /* ── Helpers ── */
  const findContainerForItem = React.useCallback(
    (itemId: string, releaseList: RoadmapReleaseWithItems[]) =>
      releaseList.find((r) => r.items.some((i) => i.id === itemId)),
    []
  );

  /* ── Drag handlers ── */
  const handleDragStart = React.useCallback(
    (event: DragStartEvent) => {
      setActiveId(event.active.id);
      dragSnapshot.current = localReleases;
    },
    [localReleases]
  );

  const handleDragOver = React.useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeInfo = parseDndId(active.id);
      const overInfo = parseDndId(over.id);
      if (!activeInfo || !overInfo || activeInfo.type !== "item") return;

      setLocalReleases((prev) => {
        const activeContainer = findContainerForItem(activeInfo.id, prev);
        if (!activeContainer) return prev;

        let overContainerId: string;
        if (overInfo.type === "release") {
          overContainerId = overInfo.id;
        } else {
          const oc = findContainerForItem(overInfo.id, prev);
          if (!oc) return prev;
          overContainerId = oc.id;
        }

        // Same container — skip cross-container logic
        if (activeContainer.id === overContainerId) return prev;

        const movedItem = activeContainer.items.find(
          (i) => i.id === activeInfo.id
        );
        if (!movedItem) return prev;

        const sourceItems = activeContainer.items.filter(
          (i) => i.id !== activeInfo.id
        );
        const targetRelease = prev.find((r) => r.id === overContainerId);
        if (!targetRelease) return prev;

        const targetItems = [...targetRelease.items];

        if (overInfo.type === "item") {
          const overIndex = targetItems.findIndex(
            (i) => i.id === overInfo.id
          );
          targetItems.splice(
            overIndex >= 0 ? overIndex : targetItems.length,
            0,
            movedItem
          );
        } else {
          targetItems.push(movedItem);
        }

        return prev.map((r) => {
          if (r.id === activeContainer.id)
            return { ...r, items: sourceItems };
          if (r.id === overContainerId) return { ...r, items: targetItems };
          return r;
        });
      });
    },
    [findContainerForItem]
  );

  const handleDragEnd = React.useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      const snapshot = dragSnapshot.current;
      dragSnapshot.current = null;
      setActiveId(null);

      if (!over || !snapshot) return;

      const activeInfo = parseDndId(active.id);
      const overInfo = parseDndId(over.id);
      if (!activeInfo || !overInfo) return;

      /* ── Release reorder ── */
      if (activeInfo.type === "release" && overInfo.type === "release") {
        if (activeInfo.id === overInfo.id) return;

        setLocalReleases((prev) => {
          const oldIndex = prev.findIndex((r) => r.id === activeInfo.id);
          const newIndex = prev.findIndex((r) => r.id === overInfo.id);
          if (oldIndex === -1 || newIndex === -1) return prev;
          return arrayMove(prev, oldIndex, newIndex);
        });

        try {
          const currentOrder = arrayMove(
            snapshot,
            snapshot.findIndex((r) => r.id === activeInfo.id),
            snapshot.findIndex((r) => r.id === overInfo.id)
          );
          const formData = new FormData();
          formData.set("platformId", platformId);
          formData.set(
            "releaseIds",
            JSON.stringify(currentOrder.map((r) => r.id))
          );
          await reorderReleases(formData);
        } catch {
          setLocalReleases(snapshot);
          toast.error("Failed to reorder releases. Changes reverted.");
        }
        return;
      }

      /* ── Item reorder / cross-release move ── */
      if (activeInfo.type === "item") {
        const originalContainer = findContainerForItem(
          activeInfo.id,
          snapshot
        );
        // After onDragOver, the item may have moved containers in local state
        const currentReleases = localReleases;
        const currentContainer = findContainerForItem(
          activeInfo.id,
          currentReleases
        );

        if (!originalContainer || !currentContainer) return;

        if (originalContainer.id === currentContainer.id) {
          /* Same-container reorder */
          if (overInfo.type !== "item") return;

          const oldIndex = currentContainer.items.findIndex(
            (i) => i.id === activeInfo.id
          );
          const newIndex = currentContainer.items.findIndex(
            (i) => i.id === overInfo.id
          );
          if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex)
            return;

          const newItems = arrayMove(currentContainer.items, oldIndex, newIndex);
          setLocalReleases((prev) =>
            prev.map((r) =>
              r.id === currentContainer.id ? { ...r, items: newItems } : r
            )
          );

          try {
            await reorderItemsAction({
              roadmapReleaseId: currentContainer.id,
              itemIds: newItems.map((i) => i.id),
            });
          } catch {
            setLocalReleases(snapshot);
            toast.error("Failed to reorder items. Changes reverted.");
          }
        } else {
          /* Cross-container move — visual update already applied by onDragOver */
          try {
            await moveItemAction({
              itemId: activeInfo.id,
              targetReleaseId: currentContainer.id,
            });
          } catch {
            setLocalReleases(snapshot);
            toast.error("Failed to move item. Changes reverted.");
          }
        }
      }
    },
    [localReleases, findContainerForItem, platformId]
  );

  const handleDragCancel = React.useCallback(() => {
    const snapshot = dragSnapshot.current;
    dragSnapshot.current = null;
    setActiveId(null);
    if (snapshot) setLocalReleases(snapshot);
  }, []);

  /* ── Active drag data for DragOverlay ── */
  const activeParsed = activeId ? parseDndId(activeId) : null;

  const activeItem = React.useMemo(() => {
    if (!activeParsed || activeParsed.type !== "item") return null;
    for (const r of localReleases) {
      const item = r.items.find((i) => i.id === activeParsed.id);
      if (item) return item;
    }
    return null;
  }, [activeParsed, localReleases]);

  const activeRelease = React.useMemo(() => {
    if (!activeParsed || activeParsed.type !== "release") return null;
    return localReleases.find((r) => r.id === activeParsed.id) ?? null;
  }, [activeParsed, localReleases]);

  /* ── Computed DnD IDs ── */
  const releaseDndIds = localReleases.map((r) => toReleaseDndId(r.id));

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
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
            <SortableContext
              items={releaseDndIds}
              strategy={horizontalListSortingStrategy}
            >
              {localReleases.map((release, index) => (
                <SortableReleaseColumn
                  key={release.id}
                  release={release}
                  items={release.items}
                  depthIndex={index}
                  platformId={platformId}
                  addItemReleaseId={addItemReleaseId}
                  setAddItemReleaseId={setAddItemReleaseId}
                  setEditRelease={setEditRelease}
                  onRemoveItem={onRemoveItem}
                  onToggleItemVisibility={onToggleItemVisibility}
                />
              ))}
            </SortableContext>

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
        {/* Drag overlay — semi-transparent preview of dragged element          */}
        {/* ------------------------------------------------------------------ */}
        <DragOverlay dropAnimation={null}>
          {activeItem && (
            <div
              style={{
                transform: "scale(1.03) rotate(2deg)",
                boxShadow:
                  "0 20px 60px -10px oklch(0 0 0 / 0.25), 0 8px 20px -6px oklch(0 0 0 / 0.15)",
                opacity: 0.9,
                width: "var(--radix-popover-trigger-width, 18rem)",
              }}
            >
              <RoadmapItemCard item={activeItem} isAdmin />
            </div>
          )}
          {activeRelease && (
            <div
              style={{
                transform: "scale(1.03) rotate(2deg)",
                boxShadow:
                  "0 20px 60px -10px oklch(0 0 0 / 0.25), 0 8px 20px -6px oklch(0 0 0 / 0.15)",
                opacity: 0.85,
                maxHeight: "24rem",
                overflow: "hidden",
              }}
            >
              <ReleaseColumn
                release={activeRelease}
                depthIndex={0}
                isAdmin={false}
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>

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
