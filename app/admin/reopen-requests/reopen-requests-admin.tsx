"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";
import type { FeedbackStatus } from "@prisma/client";

import { StatusBadge } from "@/components/feedback/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ReopenRequestItem = {
  id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: Date;
  feedbackId: string;
  feedback: {
    id: string;
    title: string;
    status: FeedbackStatus;
    platform: { name: string; slug: string };
  };
  requester: { name: string | null; email: string | null };
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function truncate(value: string, length = 200) {
  if (value.length <= length) return value;
  return `${value.slice(0, length).trim()}...`;
}

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

export function ReopenRequestsAdmin({
  requests,
}: {
  requests: ReopenRequestItem[];
}) {
  const [items, setItems] = React.useState(requests);
  const [processing, setProcessing] = React.useState<string | null>(null);

  const handleAction = async (requestId: string, action: "approve" | "reject") => {
    setProcessing(requestId);
    try {
      const res = await fetch(`/api/admin/reopen-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((r) => r.id !== requestId));
      }
    } catch {
      /* empty */
    } finally {
      setProcessing(null);
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      <motion.div variants={itemVariants} className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Reopen Requests
        </h1>
        <p className="text-sm text-muted-foreground">
          Review and manage pending reopen requests from users.
        </p>
      </motion.div>

      {items.length === 0 ? (
        <motion.div variants={itemVariants}>
          <div className="rounded-xl border border-dashed border-border/60 px-6 py-12 text-center">
            <RotateCcw className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm text-muted-foreground">
              No pending reopen requests.
            </p>
          </div>
        </motion.div>
      ) : (
        <motion.div variants={containerVariants} className="space-y-4">
          {items.map((request) => (
            <motion.div
              key={request.id}
              variants={itemVariants}
              className="rounded-xl border bg-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <Link
                    href={`/admin/feedback/${request.feedback.id}`}
                    className="text-base font-semibold text-foreground hover:underline underline-offset-2"
                  >
                    {request.feedback.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span>{request.feedback.platform.name}</span>
                    <span className="h-3 w-px bg-border" />
                    <StatusBadge status={request.feedback.status} />
                  </div>
                </div>
                <Badge variant="secondary" className="gap-1">
                  <Clock className="h-3 w-3" />
                  Pending
                </Badge>
              </div>

              <div className="rounded-lg border bg-background/50 p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">
                    {request.requester.name ?? request.requester.email ?? "Unknown"}
                  </span>
                  <span className="text-muted-foreground" suppressHydrationWarning>
                    {formatDate(request.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                  {truncate(request.reason)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="gap-1.5"
                  disabled={processing === request.id}
                  onClick={() => handleAction(request.id, "approve")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  disabled={processing === request.id}
                  onClick={() => handleAction(request.id, "reject")}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
