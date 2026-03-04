"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export function ReopenRequestButton({ feedbackId }: { feedbackId: string }) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  const handleSubmit = async () => {
    if (!reason.trim()) {
      setError("Please provide a reason.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/feedback/${feedbackId}/reopen-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const messages: Record<string, string> = {
          not_terminal: "This item is not in a resolved status.",
          window_expired: "The reopen request window has expired.",
          not_commenter: "Only commenters or the author can request a reopen.",
          already_pending: "You already have a pending reopen request for this item.",
        };
        setError(messages[data.error] ?? "Something went wrong. Please try again.");
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        setOpen(false);
        setReason("");
        setSuccess(false);
        window.location.reload();
      }, 1500);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" />
          Request Reopen
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Reopen</DialogTitle>
          <DialogDescription>
            Submit a request to reopen this feedback item. An admin will review your request.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-700 dark:text-green-400">
            Request submitted successfully! An admin will review it.
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <label htmlFor="reopen-reason" className="text-sm font-medium">
                Why should this item be reopened?
              </label>
              <Textarea
                id="reopen-reason"
                placeholder="e.g., The fix didn't resolve the issue, or new information has surfaced..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                maxLength={2000}
              />
              <div className="text-xs text-muted-foreground text-right">
                {reason.length}/2000
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}
          </>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          {!success && (
            <Button onClick={handleSubmit} disabled={submitting || !reason.trim()}>
              {submitting ? "Submitting..." : "Submit Request"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
