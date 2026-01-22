"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, Check, Lightbulb, Loader2, MessageSquare, Sparkles } from "lucide-react";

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

type ClarifyingQuestion = {
  question: string;
  type: "text" | "choice";
  choices?: string[];
};

type FeedbackType = "BUG" | "FEATURE" | "IMPROVEMENT" | "OTHER";

const feedbackTypes = [
  { value: "BUG", label: "Report a Bug", icon: AlertCircle, color: "text-type-bug" },
  { value: "FEATURE", label: "Suggest a new Feature", icon: Lightbulb, color: "text-type-feature" },
  { value: "IMPROVEMENT", label: "Suggest An Improvement to an Existing Feature", icon: Sparkles, color: "text-type-improvement" },
  { value: "OTHER", label: "Give Us Other Feedback", icon: MessageSquare, color: "text-type-other" },
] as const;

type AnalysisState = "idle" | "analyzing" | "done";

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

  const [analysisState, setAnalysisState] = React.useState<AnalysisState>("idle");
  const [duplicates, setDuplicates] = React.useState<DuplicateItem[]>([]);
  const [questions, setQuestions] = React.useState<ClarifyingQuestion[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [hasAnalyzed, setHasAnalyzed] = React.useState(false);

  const analysisRef = React.useRef<AbortController | null>(null);

  const clarifications = React.useMemo(() => {
    const lines: string[] = [];
    for (const q of questions) {
      const a = (answers[q.question] ?? "").trim();
      if (!a) continue;
      lines.push(`Q: ${q.question}`);
      lines.push(`A: ${a}`);
      lines.push("");
    }
    return lines.join("\n").trim();
  }, [questions, answers]);

  const canAnalyze = title.trim().length >= 4 && description.trim().length >= 10;

  async function runAnalysis() {
    if (!showAiTools || !canAnalyze) return;

    analysisRef.current?.abort();
    analysisRef.current = new AbortController();

    setAnalysisState("analyzing");
    const t = title.trim();
    const d = description.trim();

    try {
      const [dupesRes, clarifyRes, categorizeRes] = await Promise.all([
        fetch("/api/llm/duplicates", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ platformSlug, title: t, description: d }),
          signal: analysisRef.current.signal,
        }),
        fetch("/api/llm/clarify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title: t, description: d }),
          signal: analysisRef.current.signal,
        }),
        fetch("/api/llm/categorize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title: t, description: d }),
          signal: analysisRef.current.signal,
        }),
      ]);

      if (dupesRes.ok) {
        const json = (await dupesRes.json()) as { duplicates?: DuplicateItem[] };
        setDuplicates(Array.isArray(json.duplicates) ? json.duplicates : []);
      }
      if (clarifyRes.ok) {
        const json = (await clarifyRes.json()) as { questions?: ClarifyingQuestion[] };
        const qs = Array.isArray(json.questions) ? json.questions : [];
        setQuestions(qs);
        setAnswers((prev) => {
          const next: Record<string, string> = {};
          for (const q of qs) next[q.question] = prev[q.question] ?? "";
          return next;
        });
      }
      if (categorizeRes.ok) {
        const json = (await categorizeRes.json()) as { type?: typeof type };
        if (json.type && type === "OTHER") setType(json.type);
      }

      setHasAnalyzed(true);
      setAnalysisState("done");
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setAnalysisState("idle");
    }
  }

  function handleDescriptionBlur() {
    if (showAiTools && canAnalyze && !hasAnalyzed) {
      runAnalysis();
    }
  }

  function handleTitleBlur() {
    if (showAiTools && canAnalyze && !hasAnalyzed) {
      runAnalysis();
    }
  }

  function setAnswer(question: string, value: string) {
    setAnswers((prev) => ({ ...prev, [question]: value }));
  }

  function toggleChoice(question: string, choice: string) {
    setAnswers((prev) => {
      const current = prev[question] ?? "";
      return { ...prev, [question]: current === choice ? "" : choice };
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
          onBlur={handleTitleBlur}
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
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {feedbackTypes.map((t) => {
            const isSelected = type === t.value;
            const Icon = t.icon;
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => setType(t.value)}
                className={`relative flex items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border bg-card hover:border-primary/30 hover:bg-primary/5"
                }`}
              >
                {Icon && (
                  <Icon
                    className={`h-5 w-5 shrink-0 ${isSelected ? t.color : "text-muted-foreground"}`}
                  />
                )}
                <span>{t.label}</span>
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
          onBlur={handleDescriptionBlur}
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
        <AnimatePresence mode="wait">
          {analysisState === "analyzing" && (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking your submission...
            </motion.div>
          )}

          {analysisState === "done" && questions.length === 0 && duplicates.length === 0 && (
            <motion.div
              key="all-good"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 text-sm text-status-completed"
            >
              <Check className="h-4 w-4" />
              Your feedback looks clear and actionable
            </motion.div>
          )}
        </AnimatePresence>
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
              <Card className="border-border/50 bg-muted/30">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between gap-2 text-base">
                    <span className="flex items-center gap-2 text-foreground">
                      <Lightbulb className="h-4 w-4 text-primary" />
                      A few quick questions
                    </span>
                    <span className="text-xs font-normal text-muted-foreground">
                      Optional
                    </span>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    These help engineers understand your request better, but feel free to skip any.
                  </p>
                </CardHeader>
                <CardContent className="space-y-5">
                  {questions.map((q, index) => (
                    <motion.div
                      key={q.question}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="space-y-2"
                    >
                      <label className="text-sm font-medium">{q.question}</label>
                      {q.type === "choice" && q.choices && q.choices.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {q.choices.map((choice) => {
                            const isSelected = answers[q.question] === choice;
                            return (
                              <button
                                key={choice}
                                type="button"
                                onClick={() => toggleChoice(q.question, choice)}
                                className={`rounded-full border px-3 py-1.5 text-sm transition-all ${
                                  isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                                }`}
                              >
                                {choice}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <Input
                          value={answers[q.question] ?? ""}
                          onChange={(e) => setAnswer(q.question, e.target.value)}
                          placeholder="Your answer (optional)"
                          className="transition-shadow focus:shadow-md focus:shadow-primary/5"
                        />
                      )}
                    </motion.div>
                  ))}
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
