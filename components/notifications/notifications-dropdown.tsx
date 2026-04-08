"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { overlayPanelClassName } from "@/components/ui/overlay-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { BADGE_DEFINITIONS } from "@/lib/gamification/rules";
import { useFetchOnOpen } from "@/lib/use-fetch-on-open";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { selectUnreadCount, setUnreadCount, setLastFetchedAt } from "@/lib/store/slices/notifications-slice";
import type { BadgeKey } from "@prisma/client";

type ApiNotification = {
  id: string;
  type: "STATUS_CHANGE" | "NEW_COMMENT" | "BADGE_EARNED" | "MENTION" | "REOPEN_REQUEST";
  createdAt: string;
  readAt: string | null;
  statusFrom: string | null;
  statusTo: string | null;
  badgeKey: BadgeKey | null;
  feedback: {
    id: string;
    title: string;
    platform: { name: string; slug: string };
  } | null;
  comment: {
    content: string;
    user: { name: string | null; email: string | null };
  } | null;
};

const LIST_LIMIT = 12;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatStatus(value: string) {
  return titleCase(value.replace(/_/g, " "));
}

function truncate(value: string, length = 140) {
  if (value.length <= length) return value;
  return `${value.slice(0, length).trim()}...`;
}

export function NotificationsDropdown() {
  const dispatch = useAppDispatch();
  const unreadCount = useAppSelector(selectUnreadCount);
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<ApiNotification[]>([]);
  const [status, setStatus] = React.useState<"idle" | "loading" | "error">("idle");
  const [bulkAction, setBulkAction] = React.useState<"idle" | "marking" | "dismissing">("idle");

  const refresh = React.useCallback(async () => {
    setStatus("loading");
    try {
      const response = await fetch(`/api/notifications?limit=${LIST_LIMIT}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Request failed");
      const data = (await response.json()) as {
        notifications?: ApiNotification[];
        unreadCount?: number;
      };
      const notifications = Array.isArray(data.notifications) ? data.notifications : [];
      setItems(notifications);
      if (typeof data.unreadCount === "number") {
        dispatch(setUnreadCount(data.unreadCount));
      }
      // Sync the fetch timestamp so the header's loadUnreadCount respects the dedup window
      dispatch(setLastFetchedAt(Date.now()));
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }, [dispatch]);

  useFetchOnOpen(open, refresh);

  const handleDismiss = React.useCallback(
    async (notification: ApiNotification) => {
      setItems((prev) => prev.filter((item) => item.id !== notification.id));
      if (!notification.readAt) {
        dispatch(setUnreadCount(Math.max(0, unreadCount - 1)));
      }
      await fetch(`/api/notifications/${notification.id}`, { method: "DELETE" });
    },
    [dispatch, unreadCount]
  );

  const handleMarkRead = React.useCallback(
    (notification: ApiNotification) => {
      if (notification.readAt) return;
      setItems((prev) =>
        prev.map((item) =>
          item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
        )
      );
      dispatch(setUnreadCount(Math.max(0, unreadCount - 1)));
      fetch(`/api/notifications/${notification.id}`, { method: "PATCH", keepalive: true });
    },
    [dispatch, unreadCount]
  );

  const handleMarkAllRead = React.useCallback(async () => {
    if (unreadCount === 0) return;
    setBulkAction("marking");
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) => (item.readAt ? item : { ...item, readAt: now }))
    );
    dispatch(setUnreadCount(0));
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      if (!response.ok) throw new Error("Request failed");
    } catch {
      refresh();
    } finally {
      setBulkAction("idle");
    }
  }, [dispatch, refresh, unreadCount]);

  const handleDismissAll = React.useCallback(async () => {
    if (items.length === 0) return;
    setBulkAction("dismissing");
    setItems([]);
    dispatch(setUnreadCount(0));
    try {
      const response = await fetch("/api/notifications", { method: "DELETE" });
      if (!response.ok) throw new Error("Request failed");
    } catch {
      refresh();
    } finally {
      setBulkAction("idle");
    }
  }, [dispatch, items.length, refresh]);

  const isBusy = status === "loading" || bulkAction !== "idle";
  const hasNotifications = items.length > 0;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <IconButton aria-label="Notifications">
          <span className="sr-only">Notifications</span>
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-1 -top-1 h-5 min-w-5 rounded-full px-1 text-[10px] leading-[18px]"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={12}
        className={cn(overlayPanelClassName, "w-[360px] max-w-[calc(100vw-2rem)] sm:w-[420px]")}
      >
        <div className="border-b border-border/70">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="text-sm font-semibold">Notifications</div>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-[11px]">
                {unreadCount} unread
              </Badge>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 px-4 pb-3">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || isBusy}
            >
              Mark all read
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
              onClick={handleDismissAll}
              disabled={!hasNotifications || isBusy}
            >
              Dismiss all
            </Button>
          </div>
        </div>
        <div className="max-h-[420px] overflow-y-auto px-3 py-3">
          {status === "loading" ? (
            <NotificationsSkeleton />
          ) : status === "error" ? (
            <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted-foreground">
              <div>Unable to load notifications.</div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={refresh}
              >
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted-foreground">
              You are all caught up.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  onDismiss={handleDismiss}
                  onMarkRead={handleMarkRead}
                />
              ))}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="rounded-xl border border-border/60 bg-card p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="mt-3 h-4 w-3/4" />
          <Skeleton className="mt-2 h-3 w-5/6" />
          <Skeleton className="mt-3 h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

const NotificationRow = React.memo(function NotificationRow({
  notification,
  onDismiss,
  onMarkRead,
}: {
  notification: ApiNotification;
  onDismiss: (notification: ApiNotification) => void | Promise<void>;
  onMarkRead: (notification: ApiNotification) => void;
}) {
  const [offset, setOffset] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);
  const [collapsing, setCollapsing] = React.useState(false);
  const [rowHeight, setRowHeight] = React.useState<number | null>(null);
  const start = React.useRef({ x: 0, y: 0 });
  const moved = React.useRef(false);
  const rowRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!dismissed) return;
    setOffset(-220);
    if (rowRef.current) {
      setRowHeight(rowRef.current.getBoundingClientRect().height);
    }
    const raf = window.requestAnimationFrame(() => {
      setCollapsing(true);
    });
    const timer = window.setTimeout(() => {
      onDismiss(notification);
    }, 320);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [dismissed, notification, onDismiss]);

  React.useEffect(() => {
    if (!rowRef.current || rowHeight !== null) return;
    setRowHeight(rowRef.current.getBoundingClientRect().height);
  }, [rowHeight]);

  const isUnread = !notification.readAt;
  const isComment = notification.type === "NEW_COMMENT";
  const isStatus = notification.type === "STATUS_CHANGE";
  const isBadge = notification.type === "BADGE_EARNED";
  const isMention = notification.type === "MENTION";
  const isReopenRequest = notification.type === "REOPEN_REQUEST";
  const author =
    notification.comment?.user?.name ??
    notification.comment?.user?.email ??
    "Someone";

  const badgeDefinition = notification.badgeKey
    ? BADGE_DEFINITIONS.find((badge) => badge.key === notification.badgeKey)
    : null;
  const badgeTitle = badgeDefinition?.title ?? "Badge earned";
  const badgeDescription = badgeDefinition?.description ?? "You earned a badge.";

  const statusText = notification.statusTo
    ? notification.statusFrom
      ? `Status changed from ${formatStatus(notification.statusFrom)} to ${formatStatus(
          notification.statusTo
        )}`
      : `Status changed to ${formatStatus(notification.statusTo)}`
    : "";

  const deleteReveal = dismissed ? 1 : Math.min(1, Math.abs(offset) / 80);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dismissed) return;
    start.current = { x: event.clientX, y: event.clientY };
    moved.current = false;
    setDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || dismissed) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    if (!moved.current && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
    if (Math.abs(dx) <= Math.abs(dy)) return;
    moved.current = true;
    const next = Math.max(-160, Math.min(0, dx));
    setOffset(next);
  };

  const finishSwipe = () => {
    if (!dragging) return;
    setDragging(false);
    if (offset < -90) {
      setDismissed(true);
      return;
    }
    setOffset(0);
  };

  const handleDelete = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setDismissed(true);
  };

  const handleItemClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (moved.current || dismissed) {
      event.preventDefault();
      return;
    }
    onMarkRead(notification);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (dismissed) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      setDismissed(true);
    }
  };

  const detailHref = isBadge
    ? "/leaderboard#your-badges"
    : notification.feedback
      ? `/feedback/${notification.feedback.id}`
      : "/leaderboard#your-badges";

  const labelText = isComment
    ? "New comment"
    : isMention
      ? "Mention"
      : isStatus
        ? "Status update"
        : isReopenRequest
          ? "Reopen request"
          : "Badge earned";
  const labelVariant = isComment ? "secondary" : isMention ? "outline" : isBadge ? "outline" : isReopenRequest ? "secondary" : "default";

  return (
    <div
      ref={rowRef}
      className={cn(
        "transition-[max-height,opacity,margin-top] duration-300 ease-in-out",
        collapsing && "opacity-0"
      )}
      style={{
        maxHeight: collapsing ? 0 : rowHeight ?? undefined,
        marginTop: collapsing ? 0 : undefined,
        overflow: "hidden",
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        className={cn(
          "group relative overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm transition-shadow",
          isUnread && "border-primary/40"
        )}
      >
        <div
          className="absolute inset-0 flex items-center justify-end bg-gradient-to-l from-destructive via-destructive/80 to-destructive/30 px-4"
          style={{ opacity: deleteReveal }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-primary-foreground/90">
            <span className="rounded-full bg-primary-foreground/20 p-2">
              <Trash2 className="h-4 w-4" />
            </span>
            <span>Delete</span>
          </div>
        </div>
        <div
          className={cn(
            "relative flex w-full gap-3 bg-card px-4 py-3",
            dragging ? "transition-none" : "transition-[transform,opacity] duration-300 ease-out"
          )}
          style={{
            transform: `translateX(${dismissed ? -220 : offset}px)`,
            opacity: dismissed ? 0 : 1,
            touchAction: "pan-y",
            pointerEvents: dismissed ? "none" : "auto",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishSwipe}
          onPointerCancel={finishSwipe}
        >
          <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <Badge variant={labelVariant} className="px-2 py-0.5">
              {labelText}
            </Badge>
            {isUnread && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
            <span suppressHydrationWarning>{formatDate(notification.createdAt)}</span>
          </div>
          <Link
            href={detailHref}
            onClick={handleItemClick}
            className="space-y-1 text-sm"
          >
            <div className="font-medium text-foreground">
              {isBadge ? badgeTitle : notification.feedback?.title ?? "Feedback update"}
            </div>
            {isComment && notification.comment ? (
              <div className="text-muted-foreground">
                {author} commented - {truncate(notification.comment.content)}
              </div>
            ) : null}
            {isMention ? (
              <div className="text-muted-foreground">
                {notification.comment
                  ? `${author} mentioned you - ${truncate(notification.comment.content)}`
                  : `You were mentioned in ${notification.feedback?.title ?? "feedback"}`}
              </div>
            ) : null}
            {isStatus && statusText ? (
              <div className="text-muted-foreground">{statusText}</div>
            ) : null}
            {isBadge ? (
              <div className="text-muted-foreground">{badgeDescription}</div>
            ) : null}
            {isReopenRequest ? (
              <div className="text-muted-foreground">
                A reopen request was submitted or updated
              </div>
            ) : null}
            <div className="text-xs text-muted-foreground">
              {isBadge
                ? "View your badges"
                : notification.feedback?.platform.name ?? "Feedback update"}
            </div>
          </Link>
        </div>
          <IconButton
            type="button"
            onClick={handleDelete}
            className="mt-0.5 text-muted-foreground hover:text-destructive"
            aria-label="Delete notification"
          >
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
});
