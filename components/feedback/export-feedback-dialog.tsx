"use client";

import * as React from "react";
import { Download, Loader2, Info, Check, Search, ClipboardCopy } from "lucide-react";
import { toast } from "sonner";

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
import { Input } from "@/components/ui/input";
import { exportFeedback } from "@/app/actions/export-feedback";
import {
  EXPORT_FEEDBACK_TYPES,
  EXPORT_FEEDBACK_STATUSES,
  type FeedbackType,
  type FeedbackStatus,
} from "@/lib/export/types";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const TYPE_LABELS: Record<FeedbackType, string> = {
  BUG: "Bug",
  FEATURE: "Feature",
  IMPROVEMENT: "Improvement",
  SUCCESS: "Success",
  OTHER: "Other",
};

const STATUS_LABELS: Record<FeedbackStatus, string> = {
  NEW: "New",
  UNDER_REVIEW: "Under Review",
  PLANNED: "Planned",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  DECLINED: "Declined",
  FIXED: "Fixed",
  SHIPPED: "Shipped",
  NOT_A_BUG: "Not a Bug",
};

function toggleItem<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];
}

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface ExportFeedbackDialogProps {
  mode: "platform" | "admin";
  platformId?: string;
  platformName?: string;
  platforms?: { id: string; name: string; slug: string }[];
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function ExportFeedbackDialog({
  mode,
  platformId,
  platformName,
  platforms,
}: ExportFeedbackDialogProps) {
  /* ---- state ---- */
  const [open, setOpen] = React.useState(false);
  const [selectedPlatformIds, setSelectedPlatformIds] = React.useState<string[]>([]);
  const [types, setTypes] = React.useState<FeedbackType[]>([]);
  const [statuses, setStatuses] = React.useState<FeedbackStatus[]>([]);
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [isPending, setIsPending] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [limitHit, setLimitHit] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  /* Reset state when dialog opens */
  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setSelectedPlatformIds(
        mode === "platform" && platformId ? [platformId] : []
      );
      setTypes([]);
      setStatuses([]);
      setDateFrom("");
      setDateTo("");
      setSearch("");
      setLimitHit(false);
      setCopied(false);
    }
  }

  /* ---- build filters ---- */
  function buildFilters() {
    return {
      platformIds:
        mode === "platform" && platformId
          ? [platformId]
          : selectedPlatformIds,
      types,
      statuses,
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
      search: search.trim(),
      labels: [],
    };
  }

  /* ---- download ---- */
  async function handleDownload() {
    setIsPending(true);
    try {
      const result = await exportFeedback(buildFilters());
      const blob = new Blob([result.markdown], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.metadata.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (result.metadata.limitHit) {
        setLimitHit(true);
        toast.info("Export limited to 500 items.");
      }
    } catch {
      toast.error("Failed to export feedback.");
    } finally {
      setIsPending(false);
    }
  }

  /* ---- clipboard ---- */
  async function handleCopy() {
    setIsPending(true);
    try {
      const result = await exportFeedback(buildFilters());

      if (!navigator?.clipboard?.writeText) {
        toast.error("Clipboard not available in this browser.");
        return;
      }

      await navigator.clipboard.writeText(result.markdown);
      setCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);

      if (result.metadata.limitHit) {
        setLimitHit(true);
        toast.info("Export limited to 500 items.");
      }
    } catch {
      toast.error("Failed to copy to clipboard.");
      setCopied(false);
    } finally {
      setIsPending(false);
    }
  }

  /* ---- render ---- */
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
          <Download className="h-3.5 w-3.5" />
          Export
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Export feedback</DialogTitle>
          <DialogDescription>
            Generate a markdown file optimised for LLM context windows.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* ---- Platform ---- */}
          {mode === "platform" && platformName ? (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Platform</legend>
              <p className="text-sm text-muted-foreground">{platformName}</p>
            </fieldset>
          ) : null}

          {mode === "admin" && platforms && platforms.length > 0 ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Platforms</legend>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                {platforms.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPlatformIds.includes(p.id)}
                      onChange={() =>
                        setSelectedPlatformIds((prev) => toggleItem(prev, p.id))
                      }
                      disabled={isPending}
                      className="accent-primary h-4 w-4 rounded border-border"
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          {/* ---- Type filter ---- */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Type</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {EXPORT_FEEDBACK_TYPES.map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={types.includes(t)}
                    onChange={() => setTypes((prev) => toggleItem(prev, t))}
                    disabled={isPending}
                    className="accent-primary h-4 w-4 rounded border-border"
                  />
                  {TYPE_LABELS[t]}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Leave all unchecked to include every type.
            </p>
          </fieldset>

          {/* ---- Status filter ---- */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Status</legend>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
              {EXPORT_FEEDBACK_STATUSES.map((s) => (
                <label key={s} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={statuses.includes(s)}
                    onChange={() =>
                      setStatuses((prev) => toggleItem(prev, s))
                    }
                    disabled={isPending}
                    className="accent-primary h-4 w-4 rounded border-border"
                  />
                  {STATUS_LABELS[s]}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Leave all unchecked to include every status.
            </p>
          </fieldset>

          {/* ---- Date range ---- */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Date range</legend>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="export-date-from" className="text-xs text-muted-foreground">
                  From
                </label>
                <Input
                  id="export-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  disabled={isPending}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="export-date-to" className="text-xs text-muted-foreground">
                  To
                </label>
                <Input
                  id="export-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          </fieldset>

          {/* ---- Search ---- */}
          <div className="space-y-1.5">
            <label htmlFor="export-search" className="text-sm font-medium">
              Search
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="export-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by keyword…"
                className="pl-9"
                disabled={isPending}
              />
            </div>
          </div>

          {/* ---- Limit banner ---- */}
          {limitHit ? (
            <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-sm text-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Export was capped at <strong>500</strong> items. Narrow your
                filters to capture everything.
              </span>
            </div>
          ) : null}
        </div>

        <DialogFooter className="pt-2">
          <Button
            variant="outline"
            onClick={handleCopy}
            disabled={isPending}
            className="gap-2"
          >
            {copied ? (
              <Check className="h-4 w-4" />
            ) : isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ClipboardCopy className="h-4 w-4" />
            )}
            {copied ? "Copied!" : "Copy to Clipboard"}
          </Button>
          <Button
            variant="default"
            onClick={handleDownload}
            disabled={isPending}
            className="gap-2"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Download .md
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
