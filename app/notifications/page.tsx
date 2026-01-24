import Link from "next/link";

import { NotificationType } from "@prisma/client";

import { requireSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { markAllNotificationsRead, markNotificationRead } from "./actions";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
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

function truncate(value: string, length = 180) {
  if (value.length <= length) return value;
  return `${value.slice(0, length).trim()}…`;
}

type NotificationItem = Awaited<ReturnType<typeof getNotifications>>["all"][number];

async function getNotifications(userId: string) {
  const include = {
    feedback: {
      select: {
        id: true,
        title: true,
        platform: { select: { name: true, slug: true } },
      },
    },
    comment: {
      select: {
        content: true,
        user: { select: { name: true, email: true } },
      },
    },
  };

  const [all, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include,
    }),
    prisma.notification.findMany({
      where: { userId, readAt: null },
      orderBy: { createdAt: "desc" },
      include,
    }),
  ]);

  return { all, unread };
}

function NotificationRow({ notification }: { notification: NotificationItem }) {
  const isUnread = !notification.readAt;
  const author =
    notification.comment?.user?.name ??
    notification.comment?.user?.email ??
    "Someone";
  const isComment = notification.type === NotificationType.NEW_COMMENT;
  const isStatus = notification.type === NotificationType.STATUS_CHANGE;

  return (
    <Card className={isUnread ? "border-primary/40" : undefined}>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isComment ? "secondary" : "default"}>
              {isComment ? "New comment" : "Status update"}
            </Badge>
            {isUnread && <Badge variant="outline">Unread</Badge>}
          </div>
          <span className="text-xs text-muted-foreground">
            {formatDate(notification.createdAt)}
          </span>
        </div>
        <CardTitle className="text-base">
          <Link
            href={`/feedback/${notification.feedback.id}`}
            className="transition-colors hover:text-foreground/80"
          >
            {notification.feedback.title}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isComment && notification.comment ? (
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>
              {author} commented
            </p>
            <p className="text-foreground/90">
              {truncate(notification.comment.content)}
            </p>
          </div>
        ) : null}
        {isStatus && notification.statusFrom && notification.statusTo ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Status changed</span>
            <Badge variant="outline">
              {formatStatus(notification.statusFrom)}
            </Badge>
            <span>→</span>
            <Badge>{formatStatus(notification.statusTo)}</Badge>
          </div>
        ) : null}
        <form
          action={(formData) => {
            return markNotificationRead({
              notificationId: String(formData.get("notificationId") ?? ""),
            });
          }}
        >
          <input type="hidden" name="notificationId" value={notification.id} />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={!isUnread}
          >
            {isUnread ? "Mark as read" : "Read"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function NotificationList({ items }: { items: NotificationItem[] }) {
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No notifications yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((notification) => (
        <NotificationRow key={notification.id} notification={notification} />
      ))}
    </div>
  );
}

export default async function NotificationsPage() {
  const session = await requireSession();
  const { all, unread } = await getNotifications(session.user.id);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Stay on top of updates to feedback you own or follow.
          </p>
        </div>
        <form action={markAllNotificationsRead}>
          <Button
            type="submit"
            variant="secondary"
            disabled={unread.length === 0}
          >
            Mark all as read
          </Button>
        </form>
      </div>

      <Tabs defaultValue="unread" className="w-full">
        <TabsList>
          <TabsTrigger value="unread">
            Unread
            {unread.length > 0 && (
              <Badge variant="secondary">{unread.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="all">
            All
            {all.length > 0 && (
              <Badge variant="secondary">{all.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="unread" className="pt-4">
          <NotificationList items={unread} />
        </TabsContent>
        <TabsContent value="all" className="pt-4">
          <NotificationList items={all} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
