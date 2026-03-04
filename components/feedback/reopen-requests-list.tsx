"use client";

import * as React from "react";
import { Clock, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ReopenRequestData = {
  id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  reviewedAt: string | null;
  requester: { name: string | null; email: string | null };
  reviewedBy: { name: string | null; email: string | null } | null;
};

function formatDate(d: string) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(d));
}

const statusConfig = {
  PENDING: {
    label: "Pending",
    icon: Clock,
    variant: "secondary" as const,
  },
  APPROVED: {
    label: "Approved",
    icon: CheckCircle2,
    variant: "default" as const,
  },
  REJECTED: {
    label: "Rejected",
    icon: XCircle,
    variant: "destructive" as const,
  },
};

export function ReopenRequestsList({
  feedbackId,
}: {
  feedbackId: string;
}) {
  const [requests, setRequests] = React.useState<ReopenRequestData[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/feedback/${feedbackId}/reopen-requests`);
        if (res.ok) {
          const data = await res.json();
          setRequests(data.reopenRequests ?? []);
        }
      } catch {
        /* empty */
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [feedbackId]);

  if (loading || requests.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          Reopen Requests
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-normal text-muted-foreground">
            {requests.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {requests.map((request) => {
          const config = statusConfig[request.status];
          const StatusIcon = config.icon;
          return (
            <div
              key={request.id}
              className="rounded-lg border bg-card p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">
                    {request.requester.name ?? request.requester.email ?? "Unknown"}
                  </span>
                  <span className="text-muted-foreground" suppressHydrationWarning>
                    {formatDate(request.createdAt)}
                  </span>
                </div>
                <Badge variant={config.variant} className="gap-1">
                  <StatusIcon className="h-3 w-3" />
                  {config.label}
                </Badge>
              </div>
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                {request.reason}
              </p>
              {request.reviewedBy && request.reviewedAt && (
                <p className="text-xs text-muted-foreground">
                  Reviewed by {request.reviewedBy.name ?? request.reviewedBy.email ?? "Admin"}{" "}
                  on {formatDate(request.reviewedAt)}
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
