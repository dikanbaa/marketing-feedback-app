"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Github,
  MessageSquare,
  Sparkles,
  Loader2,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  addFeedbackToRelease,
  addCustomItem,
  addGithubIssueItem,
  getAvailableFeedback,
  searchGithubIssuesForPlatform,
} from "@/app/admin/roadmap/actions";

/*
 * createServerAction infers empty Args for schema-validated handlers. The actual
 * runtime functions accept the schema input as their first argument. We re-type
 * the three item-creation actions so call-sites stay fully typed without `as any`.
 */
const addFeedback = addFeedbackToRelease as unknown as (
  input: { roadmapReleaseId: string; feedbackId: string }
) => Promise<void>;

const addCustom = addCustomItem as unknown as (
  input: { roadmapReleaseId: string; title: string; description?: string }
) => Promise<void>;

const addGithubIssue = addGithubIssueItem as unknown as (
  input: {
    roadmapReleaseId: string;
    title: string;
    githubIssueUrl: string;
    githubIssueNumber: number;
  }
) => Promise<void>;

/* ─── Types ─────────────────────────────────────────────────── */

type FeedbackOption = {
  id: string;
  title: string;
  type: string;
  status: string;
  voteScore: number;
  createdAt: Date;
};

type GithubIssueOption = {
  number: number;
  title: string;
  state: string;
  html_url: string;
  labels: string[];
  repoOwner: string;
  repoName: string;
};

type AddItemPopoverProps = {
  releaseId: string;
  platformId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children?: React.ReactNode;
};

/* ─── Constants ─────────────────────────────────────────────── */

const TYPE_COLORS: Record<string, string> = {
  BUG: "border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400",
  FEATURE:
    "border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  IMPROVEMENT:
    "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  OTHER:
    "border-gray-500/20 bg-gray-500/10 text-gray-600 dark:text-gray-400",
};

const STAGGER_SPRING = { type: "spring", stiffness: 400, damping: 28 } as const;

/* ─── Skeleton ──────────────────────────────────────────────── */

function PickerSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-lg border border-border/40 p-3"
          style={{
            backgroundColor: "oklch(from var(--muted) l c h / 0.3)",
          }}
        >
          <div className="h-3.5 w-3/4 rounded bg-muted" />
          <div className="mt-2 flex gap-2">
            <div className="h-4 w-14 rounded-full bg-muted" />
            <div className="h-4 w-10 rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── Empty state ───────────────────────────────────────────── */

function EmptyState({
  icon: Icon,
  message,
}: {
  icon: React.ElementType;
  message: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground/50">
      <Icon className="h-8 w-8" />
      <p className="text-xs font-medium">{message}</p>
    </div>
  );
}

/* ─── Feedback Tab ──────────────────────────────────────────── */

function FeedbackTab({
  releaseId,
  platformId,
  onSuccess,
}: {
  releaseId: string;
  platformId: string;
  onSuccess: () => void;
}) {
  const [feedback, setFeedback] = React.useState<FeedbackOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getAvailableFeedback(platformId)
      .then((data) => {
        if (!cancelled) setFeedback(data);
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load feedback");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [platformId]);

  const filtered = React.useMemo(() => {
    if (!search.trim()) return feedback;
    const q = search.toLowerCase();
    return feedback.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.type.toLowerCase().includes(q) ||
        f.status.toLowerCase().includes(q)
    );
  }, [feedback, search]);

  async function handleAdd(feedbackId: string) {
    setSubmittingId(feedbackId);
    try {
      await addFeedback({
        roadmapReleaseId: releaseId,
        feedbackId,
      });
      toast.success("Feedback added to release");
      setFeedback((prev) => prev.filter((f) => f.id !== feedbackId));
      onSuccess();
    } catch {
      toast.error("This feedback may already be in a release");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search feedback..."
          className="h-8 pl-8 text-xs"
        />
      </div>

      <div className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
        {isLoading ? (
          <PickerSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            message={
              search ? "No matching feedback" : "No feedback available"
            }
          />
        ) : (
          <AnimatePresence mode="popLayout">
            {filtered.map((f, i) => (
              <motion.button
                key={f.id}
                type="button"
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ ...STAGGER_SPRING, delay: i * 0.03 }}
                disabled={submittingId === f.id}
                onClick={() => handleAdd(f.id)}
                className={cn(
                  "group w-full rounded-lg border p-2.5 text-left transition-all duration-150",
                  "border-border/50 hover:border-primary/30 hover:shadow-sm",
                  "active:scale-[0.98]",
                  submittingId === f.id && "pointer-events-none opacity-50"
                )}
                style={{
                  backgroundColor:
                    "oklch(from var(--background) l c h / 0.5)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="line-clamp-2 text-xs font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
                    {f.title}
                  </h4>
                  <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
                    <ChevronUp className="h-2.5 w-2.5" />
                    {f.voteScore}
                  </div>
                </div>

                <div className="mt-1.5 flex items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className={cn(
                      "px-1.5 py-0 text-[10px] font-medium",
                      TYPE_COLORS[f.type] ?? TYPE_COLORS.OTHER
                    )}
                  >
                    {f.type}
                  </Badge>
                </div>

                {submittingId === f.id && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="mt-1.5 flex items-center gap-1.5 text-[10px] text-primary"
                  >
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Adding…
                  </motion.div>
                )}
              </motion.button>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

/* ─── Custom Tab ────────────────────────────────────────────── */

function CustomTab({
  releaseId,
  onSuccess,
}: {
  releaseId: string;
  onSuccess: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    try {
      await addCustom({
        roadmapReleaseId: releaseId,
        title: title.trim(),
        description: description.trim() || undefined,
      });
      toast.success("Custom item added");
      setTitle("");
      setDescription("");
      onSuccess();
    } catch {
      toast.error("Failed to add custom item");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <label
          htmlFor="custom-title"
          className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70"
        >
          Title
        </label>
        <Input
          id="custom-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter item title…"
          className="h-8 text-xs"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="custom-desc"
          className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70"
        >
          Description
          <span className="ml-1 font-normal normal-case tracking-normal text-muted-foreground/50">
            (optional)
          </span>
        </label>
        <Textarea
          id="custom-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe this item…"
          className="min-h-16 resize-none text-xs"
          rows={3}
        />
      </div>

      <Button
        type="submit"
        size="sm"
        disabled={!title.trim() || isSubmitting}
        className="w-full gap-1.5"
      >
        {isSubmitting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Sparkles
            className="h-3.5 w-3.5"
            style={{ color: "var(--roadmap-custom-accent)" }}
          />
        )}
        Add custom item
      </Button>
    </form>
  );
}

/* ─── GitHub Tab ────────────────────────────────────────────── */

function GithubTab({
  releaseId,
  platformId,
  onSuccess,
}: {
  releaseId: string;
  platformId: string;
  onSuccess: () => void;
}) {
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [hasRepos, setHasRepos] = React.useState<boolean | null>(null);
  const [issues, setIssues] = React.useState<GithubIssueOption[]>([]);
  const [submittingNumber, setSubmittingNumber] = React.useState<number | null>(
    null
  );

  // Initial load — discover repos + fetch recent issues
  React.useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    searchGithubIssuesForPlatform(platformId, "")
      .then((data) => {
        if (!cancelled) {
          setHasRepos(data.hasRepos);
          setIssues(data.issues);
        }
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load GitHub issues");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [platformId]);

  // Debounced search
  React.useEffect(() => {
    if (!search.trim()) return;

    const timeout = setTimeout(() => {
      setIsLoading(true);
      searchGithubIssuesForPlatform(platformId, search)
        .then((data) => {
          setHasRepos(data.hasRepos);
          setIssues(data.issues);
        })
        .catch(() => toast.error("Failed to search GitHub issues"))
        .finally(() => setIsLoading(false));
    }, 300);

    return () => clearTimeout(timeout);
  }, [search, platformId]);

  async function handleAdd(issue: GithubIssueOption) {
    setSubmittingNumber(issue.number);
    try {
      await addGithubIssue({
        roadmapReleaseId: releaseId,
        title: issue.title,
        githubIssueUrl: issue.html_url,
        githubIssueNumber: issue.number,
      });
      toast.success(`Issue #${issue.number} added`);
      setIssues((prev) => prev.filter((i) => i.number !== issue.number));
      onSuccess();
    } catch {
      toast.error("Failed to add GitHub issue");
    } finally {
      setSubmittingNumber(null);
    }
  }

  if (hasRepos === false) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground/50">
        <Github className="h-8 w-8" />
        <p className="text-xs font-medium">No GitHub repos linked</p>
        <p className="text-center text-[11px] text-muted-foreground/40">
          Link a repository in platform settings to search issues
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search issues…"
          className="h-8 pl-8 text-xs"
        />
      </div>

      <div className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
        {isLoading ? (
          <PickerSkeleton />
        ) : issues.length === 0 ? (
          <EmptyState
            icon={Github}
            message={search ? "No matching issues" : "No issues found"}
          />
        ) : (
          <AnimatePresence mode="popLayout">
            {issues.map((issue, i) => {
              const isOpen = issue.state === "open";

              return (
                <motion.button
                  key={`${issue.repoOwner}/${issue.repoName}#${issue.number}`}
                  type="button"
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ ...STAGGER_SPRING, delay: i * 0.03 }}
                  disabled={submittingNumber === issue.number}
                  onClick={() => handleAdd(issue)}
                  className={cn(
                    "group w-full rounded-lg border p-2.5 text-left transition-all duration-150",
                    "border-border/50 hover:shadow-sm",
                    "active:scale-[0.98]",
                    submittingNumber === issue.number &&
                      "pointer-events-none opacity-50"
                  )}
                  style={{
                    backgroundColor:
                      "oklch(from var(--background) l c h / 0.5)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <Badge
                        variant="outline"
                        className="shrink-0 gap-0.5 px-1.5 py-0 font-mono text-[10px]"
                        style={{
                          borderColor:
                            "oklch(from var(--roadmap-github-accent) l c h / 0.25)",
                          backgroundColor:
                            "oklch(from var(--roadmap-github-accent) l c h / 0.1)",
                          color: "var(--roadmap-github-accent)",
                        }}
                      >
                        #{issue.number}
                      </Badge>
                      <h4 className="line-clamp-2 text-xs font-medium leading-snug text-foreground transition-colors group-hover:text-[var(--roadmap-github-accent)]">
                        {issue.title}
                      </h4>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          isOpen ? "bg-emerald-500" : "bg-purple-500"
                        )}
                      />
                      <span
                        className={cn(
                          "text-[10px] font-medium",
                          isOpen
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-purple-600 dark:text-purple-400"
                        )}
                      >
                        {isOpen ? "Open" : "Closed"}
                      </span>
                    </div>
                  </div>

                  {submittingNumber === issue.number && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="mt-1.5 flex items-center gap-1.5 text-[10px]"
                      style={{ color: "var(--roadmap-github-accent)" }}
                    >
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Adding…
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

/* ─── Main Popover ──────────────────────────────────────────── */

export function AddItemPopover({
  releaseId,
  platformId,
  open,
  onOpenChange,
  children,
}: AddItemPopoverProps) {
  const handleSuccess = React.useCallback(() => {
    // Keep popover open to allow adding multiple items in sequence
  }, []);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {children && <PopoverTrigger asChild>{children}</PopoverTrigger>}
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[400px] max-w-[calc(100vw-2rem)] p-0"
        style={{
          backgroundColor: "var(--roadmap-glass-bg)",
          borderColor: "var(--roadmap-glass-border)",
          backdropFilter: "blur(16px)",
        }}
      >
        <Tabs defaultValue="feedback" className="gap-0">
          {/* ── Underline-style tab bar ── */}
          <TabsList className="w-full rounded-none rounded-t-md border-b bg-transparent p-0">
            <TabsTrigger
              value="feedback"
              className="flex-1 gap-1.5 rounded-none border-b-2 border-transparent py-2.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              <MessageSquare className="h-3 w-3" />
              Feedback
            </TabsTrigger>
            <TabsTrigger
              value="custom"
              className="flex-1 gap-1.5 rounded-none border-b-2 border-transparent py-2.5 text-xs data-[state=active]:border-[var(--roadmap-custom-accent)] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              <Sparkles className="h-3 w-3" />
              Custom
            </TabsTrigger>
            <TabsTrigger
              value="github"
              className="flex-1 gap-1.5 rounded-none border-b-2 border-transparent py-2.5 text-xs data-[state=active]:border-[var(--roadmap-github-accent)] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              <Github className="h-3 w-3" />
              GitHub
            </TabsTrigger>
          </TabsList>

          {/* ── Tab panels ── */}
          <div className="min-h-[320px] p-3">
            <TabsContent value="feedback" className="mt-0">
              <FeedbackTab
                releaseId={releaseId}
                platformId={platformId}
                onSuccess={handleSuccess}
              />
            </TabsContent>
            <TabsContent value="custom" className="mt-0">
              <CustomTab releaseId={releaseId} onSuccess={handleSuccess} />
            </TabsContent>
            <TabsContent value="github" className="mt-0">
              <GithubTab
                releaseId={releaseId}
                platformId={platformId}
                onSuccess={handleSuccess}
              />
            </TabsContent>
          </div>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
