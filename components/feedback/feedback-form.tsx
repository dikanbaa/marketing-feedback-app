"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, Lightbulb, Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScreenshotUpload } from "@/components/feedback/screenshot-upload";

type DuplicateItem = {
  id: string;
  title: string;
  confidence: number;
  reason: string;
};

type FeedbackType = "BUG" | "FEATURE" | "IMPROVEMENT" | "OTHER";

const feedbackTypes = [
  { value: "BUG", label: "Bug", icon: AlertCircle, color: "text-type-bug" },
  { value: "FEATURE", label: "Feature", icon: Lightbulb, color: "text-type-feature" },
  { value: "IMPROVEMENT", label: "Improvement", icon: Sparkles, color: "text-type-improvement" },
  { value: "OTHER", label: "Other", icon: null, color: "text-type-other" },
] as const;

export function FeedbackForm(props: {
  platformSlug: string;
  onScreenshotsChange?: (files: File[]) => void;
  initialTitle?: string;
  initialType?: FeedbackType;
  initialDescription?: string;
  showAiTools?: boolean;
  showScreenshots?: boolean;
}) {
  const {
    platformSlug,
    onScreenshotsChange,
    initialTitle = "",
    initialType = "OTHER",
    initialDescription = "",
    showAiTools = true,
    showScreenshots = true,
  } = props;

  const [title, setTitle] = React.useState(initialTitle);
  const [type, setType] = React.useState<FeedbackType>(initialType);
  const [description, setDescription] = React.useState(initialDescription);
  const [screenshots, setScreenshots] = React.useState<File[]>([]);

  function handleScreenshotsChange(files: File[]) {
    setScreenshots(files);
    onScreenshotsChange?.(files);
  }

  const [isAnalyzing, startTransition] = React.useTransition();
  const [duplicates, setDuplicates] = React.useState<DuplicateItem[]>([]);
  const [questions, setQuestions] = React.useState<string[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});

  const clarifications = React.useMemo(() => {
    const lines: string[] = [];
    for (const q of questions) {
      const a = (answers[q] ?? "").trim();
      if (!a) continue;
      lines.push(`Q: ${q}`);
      lines.push(`A: ${a}`);
      lines.push("");
    }
    return lines.join("\n").trim();
  }, [questions, answers]);

  function analyze() {
    if (!showAiTools) return;
    const t = title.trim();
    const d = description.trim();
    if (t.length < 4 || d.length < 10) return;

    startTransition(async () => {
      try {
        const [dupesRes, clarifyRes, categorizeRes] = await Promise.all([
          fetch("/api/llm/duplicates", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ platformSlug, title: t, description: d }),
          }),
          fetch("/api/llm/clarify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title: t, description: d }),
          }),
          fetch("/api/llm/categorize", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title: t, description: d }),
          }),
        ]);

        if (dupesRes.ok) {
          const json = (await dupesRes.json()) as { duplicates?: DuplicateItem[] };
          setDuplicates(Array.isArray(json.duplicates) ? json.duplicates : []);
        }
        if (clarifyRes.ok) {
          const json = (await clarifyRes.json()) as { questions?: string[] };
          const qs = Array.isArray(json.questions) ? json.questions : [];
          setQuestions(qs);
          setAnswers((prev) => {
            const next: Record<string, string> = {};
            for (const q of qs) next[q] = prev[q] ?? "";
            return next;
          });
        }
        if (categorizeRes.ok) {
          const json = (await categorizeRes.json()) as { type?: typeof type };
          if (json.type && type === "OTHER") setType(json.type);
        }
      } catch {
      }
    });
  }

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="space-y-2"
      >
        <label className="text-sm font-medium">Title</label>
        <Input
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add bulk export to the Customer Portal"
          className="transition-shadow focus:shadow-md focus:shadow-primary/5"
          required
        />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="space-y-2"
      >
        <label className="text-sm font-medium">Type</label>
        <input type="hidden" name="type" value={type} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {feedbackTypes.map((t) => {
            const isSelected = type === t.value;
            const Icon = t.icon;
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => setType(t.value)}
                className={`relative flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border bg-card hover:border-primary/30 hover:bg-primary/5"
                }`}
              >
                {Icon && (
                  <Icon
                    className={`h-4 w-4 ${isSelected ? t.color : "text-muted-foreground"}`}
                  />
                )}
                {t.label}
                {isSelected && (
                  <motion.div
                    layoutId="type-indicator"
                    className="absolute inset-0 rounded-lg border-2 border-primary"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="space-y-2"
      >
        <label className="text-sm font-medium">Description</label>
        <Textarea
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What are you trying to do? What's the expected behavior? Include steps if helpful."
          className="min-h-40 resize-none transition-shadow focus:shadow-md focus:shadow-primary/5"
          required
        />
      </motion.div>

      {showScreenshots && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22 }}
        >
          <ScreenshotUpload value={screenshots} onChange={handleScreenshotsChange} />
        </motion.div>
      )}

      {showAiTools && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="flex flex-wrap items-center gap-3"
        >
          <Button
            type="button"
            variant="secondary"
            onClick={analyze}
            disabled={isAnalyzing || title.trim().length < 4 || description.trim().length < 10}
            className="gap-2"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze with AI
              </>
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            Catches duplicates and suggests clarifying questions
          </p>
        </motion.div>
      )}

      {showAiTools && (
        <AnimatePresence mode="wait">
          {duplicates.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-status-review/30 bg-status-review/5">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base text-status-review">
                    <AlertCircle className="h-4 w-4" />
                    Possible duplicates found
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {duplicates.map((d, index) => (
                    <motion.div
                      key={d.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="rounded-lg border bg-card p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          className="font-medium text-primary underline-offset-4 hover:underline"
                          href={`/feedback/${d.id}`}
                          target="_blank"
                        >
                          {d.title}
                        </Link>
                        <span className="text-xs font-medium text-muted-foreground">
                          {(d.confidence * 100).toFixed(0)}% match
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{d.reason}</p>
                    </motion.div>
                  ))}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {showAiTools && (
        <AnimatePresence mode="wait">
          {questions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-primary/30 bg-primary/5">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <Lightbulb className="h-4 w-4" />
                    Quick questions to strengthen your submission
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {questions.map((q, index) => (
                    <motion.div
                      key={q}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="space-y-2"
                    >
                      <label className="text-sm font-medium">{q}</label>
                      <Input
                        value={answers[q] ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q]: e.target.value }))
                        }
                        placeholder="Your answer..."
                        className="transition-shadow focus:shadow-md focus:shadow-primary/5"
                      />
                    </motion.div>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    Answers will be appended to your submission.
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {showAiTools && <input type="hidden" name="clarifications" value={clarifications} />}
    </div>
  );
}
