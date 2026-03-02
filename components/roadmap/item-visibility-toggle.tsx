"use client";

import * as React from "react";
import { toast } from "sonner";

import { toggleItemVisibility } from "@/app/admin/roadmap/actions";
import { VisibilityIndicator } from "./visibility-indicator";

/* ─── Types ─────────────────────────────────────────────────── */

type ItemVisibilityToggleProps = {
  itemId: string;
  isVisible: boolean;
  onToggle?: () => void;
};

/* ─── Component ─────────────────────────────────────────────── */

export function ItemVisibilityToggle({
  itemId,
  isVisible,
  onToggle,
}: ItemVisibilityToggleProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [optimisticVisible, setOptimisticVisible] = React.useState(isVisible);

  // Sync with parent prop changes
  React.useEffect(() => {
    setOptimisticVisible(isVisible);
  }, [isVisible]);

  async function handleToggle() {
    if (isPending) return;

    setIsPending(true);
    const previous = optimisticVisible;
    setOptimisticVisible(!previous);

    try {
      await toggleItemVisibility({ itemId });
      onToggle?.();
    } catch {
      setOptimisticVisible(previous);
      toast.error("Failed to toggle visibility");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div
      className={isPending ? "pointer-events-none opacity-60" : undefined}
    >
      <VisibilityIndicator
        isVisible={optimisticVisible}
        onToggle={handleToggle}
      />
    </div>
  );
}
