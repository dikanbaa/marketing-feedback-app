export function calculateNewPosition(
  items: { position: number }[],
  targetIndex: number
): number {
  if (items.length === 0) {
    return 0;
  }

  if (targetIndex >= items.length) {
    return items[items.length - 1].position + 1;
  }

  if (targetIndex === 0) {
    return items[0].position / 2;
  }

  const prevPosition = items[targetIndex - 1].position;
  const nextPosition = items[targetIndex].position;

  return (prevPosition + nextPosition) / 2;
}

export function rebalancePositions(
  items: { id: string; position: number }[]
): { id: string; position: number }[] {
  const sorted = [...items].sort((a, b) => a.position - b.position);

  return sorted.map((item, index) => ({
    ...item,
    position: index,
  }));
}

export function isReleaseVisibleToPublic(release: { status: string }): boolean {
  return release.status === "PUBLISHED";
}

export function isItemVisibleToPublic(
  item: { isVisible: boolean },
  release: { status: string }
): boolean {
  return isReleaseVisibleToPublic(release) && item.isVisible;
}

export function getReleaseFutureIndex(
  releases: { id: string }[],
  releaseId: string
): number {
  return releases.findIndex((r) => r.id === releaseId);
}

export function getReleaseProgress(release: {
  items: {
    type: string;
    feedback?: { status: string } | null;
  }[];
}): { total: number; completed: number; percentage: number } {
  const total = release.items.length;

  const completed = release.items.filter((item) => {
    if (item.type !== "FEEDBACK") {
      return false;
    }

    const terminalStatuses = ["COMPLETED", "FIXED", "SHIPPED"];
    return item.feedback && terminalStatuses.includes(item.feedback.status);
  }).length;

  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  return { total, completed, percentage };
}
