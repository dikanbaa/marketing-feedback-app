"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, Check, Lightbulb, Loader2, MessageSquare, Sparkles } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScreenshotUpload } from "@/components/feedback/screenshot-upload";

export type FeedbackFormCheckState = {
  maxTitleLength: number;
  maxDescriptionLength: number;
  titleLength: number;
  descriptionLength: number;
  canAnalyze: boolean;
  isAnalyzing: boolean;
  isChecked: boolean;
  hasCheckError: boolean;
  duplicatesCount: number;
  questionsCount: number;
};

export type FeedbackFormHandle = {
  runAnalysis: () => Promise<void>;
  getCheckState: () => FeedbackFormCheckState;
};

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

const ANALYSIS_STEPS = [
  "Scanning for similar feedback",
  "Looking for clarity boosts",
  "Categorizing your idea",
  "Putting a tidy bow on it",
] as const;

type AnalysisState = "idle" | "analyzing" | "done";

const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 6000;

type FeedbackFormProps = {
  platformSlug: string;
  onScreenshotsChange?: (files: File[]) => void;
  onCheckStateChange?: (state: FeedbackFormCheckState) => void;
  showValidation?: boolean;
  initialTitle?: string;
  initialType?: FeedbackType;
  initialDescription?: string;
  showAiTools?: boolean;
  showScreenshots?: boolean;
};

export const FeedbackForm = React.forwardRef<FeedbackFormHandle, FeedbackFormProps>(function FeedbackForm(
  props,
  ref,
) {
  const {
    platformSlug,
    onScreenshotsChange,
    onCheckStateChange,
    showValidation = false,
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
  const [analysisError, setAnalysisError] = React.useState(false);
  const [duplicates, setDuplicates] = React.useState<DuplicateItem[]>([]);
  const [questions, setQuestions] = React.useState<ClarifyingQuestion[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [lastAnalyzedKey, setLastAnalyzedKey] = React.useState<string | null>(null);
  const [analysisStepIndex, setAnalysisStepIndex] = React.useState(0);

  const analysisRef = React.useRef<AbortController | null>(null);

  const analysisKey = React.useMemo(
    () => `${platformSlug}\n${title.trim()}\n${description.trim()}`,
    [platformSlug, title, description],
  );

  const titleLength = title.trim().length;
  const descriptionLength = description.trim().length;
  const canAnalyze = titleLength > 0 && descriptionLength > 0;
  const isChecked = !showAiTools || (canAnalyze && lastAnalyzedKey === analysisKey);
  const checkState = React.useMemo<FeedbackFormCheckState>(
    () => ({
      maxTitleLength: MAX_TITLE_LENGTH,
      maxDescriptionLength: MAX_DESCRIPTION_LENGTH,
      titleLength,
      descriptionLength,
      canAnalyze,
      isAnalyzing: analysisState === "analyzing",
      isChecked,
      hasCheckError: isChecked && analysisError,
      duplicatesCount: isChecked ? duplicates.length : 0,
      questionsCount: isChecked ? questions.length : 0,
    }),
    [analysisError, analysisState, canAnalyze, descriptionLength, duplicates.length, isChecked, questions.length, titleLength],
  );

  const titleMissing = titleLength === 0;
  const descriptionMissing = descriptionLength === 0;

  React.useEffect(() => {
    onCheckStateChange?.(checkState);
  }, [checkState, onCheckStateChange]);

  React.useEffect(() => {
    if (analysisState !== "analyzing") {
      setAnalysisStepIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setAnalysisStepIndex((prev) => (prev + 1) % ANALYSIS_STEPS.length);
    }, 1600);

    return () => clearInterval(interval);
  }, [analysisState]);

  function invalidateAnalysis(nextKey: string) {
    if (!showAiTools) return;
    if (!lastAnalyzedKey) return;
    if (lastAnalyzedKey === nextKey) return;
    analysisRef.current?.abort();
    setAnalysisState("idle");
    setAnalysisError(false);
    setDuplicates([]);
    setQuestions([]);
    setLastAnalyzedKey(null);
  }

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

  async function runAnalysis() {
    if (!showAiTools || !canAnalyze) return;

    analysisRef.current?.abort();
    analysisRef.current = new AbortController();

    setAnalysisState("analyzing");
    setAnalysisError(false);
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

      setLastAnalyzedKey(analysisKey);
      setAnalysisState("done");
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setAnalysisError(true);
      setLastAnalyzedKey(analysisKey);
      setAnalysisState("done");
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

  React.useImperativeHandle(
    ref,
    () => ({
      runAnalysis,
      getCheckState: () => checkState,
    }),
    [checkState, runAnalysis],
  );

  const analysisStep = ANALYSIS_STEPS[analysisStepIndex % ANALYSIS_STEPS.length];

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="space-y-2"
      >
        <div className="flex items-baseline justify-between gap-3">
          <label className="text-sm font-medium">Title</label>
          <span
            className={`text-xs ${showValidation && titleMissing ? "text-destructive" : "text-muted-foreground"}`}
          >
            {titleLength}/{MAX_TITLE_LENGTH}
          </span>
        </div>
        <Input
          name="title"
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          aria-invalid={showValidation && titleMissing}
          onChange={(e) => {
            const next = e.target.value;
            invalidateAnalysis(`${platformSlug}\n${next.trim()}\n${description.trim()}`);
            setTitle(next);
          }}
          placeholder="Add bulk export to the Customer Portal"
          className="transition-shadow focus:shadow-md focus:shadow-primary/5"
          required
        />
        {showValidation && titleMissing && (
          <div className="text-xs text-destructive">Required</div>
        )}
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
        <div className="flex items-baseline justify-between gap-3">
          <label className="text-sm font-medium">Description</label>
          <span
            className={`text-xs ${
              showValidation && descriptionMissing ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {descriptionLength}/{MAX_DESCRIPTION_LENGTH}
          </span>
        </div>
        <Textarea
          name="description"
          value={description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          aria-invalid={showValidation && descriptionMissing}
          onChange={(e) => {
            const next = e.target.value;
            invalidateAnalysis(`${platformSlug}\n${title.trim()}\n${next.trim()}`);
            setDescription(next);
          }}
          placeholder="What are you trying to do? What's the expected behavior? Include steps if helpful."
          className="min-h-40 resize-none transition-shadow focus:shadow-md focus:shadow-primary/5"
          required
        />
        {showValidation && descriptionMissing && (
          <div className="text-xs text-destructive">Required</div>
        )}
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
              className="rounded-xl border border-border/60 bg-muted/30 p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-foreground">
                      Giving your feedback a quick polish
                    </div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={analysisStep}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="text-xs text-muted-foreground"
                      >
                        {analysisStep}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
                <Loader2 className="mt-1 h-4 w-4 animate-spin text-muted-foreground" />
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="h-full w-full rounded-full bg-gradient-to-r from-primary/0 via-primary/50 to-primary/0"
                  style={{ backgroundSize: "200% 100%" }}
                  animate={{ backgroundPositionX: ["0%", "200%"] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "linear" }}
                />
              </div>
            </motion.div>
          )}

          {analysisState === "done" && isChecked && analysisError && (
            <motion.div
              key="analysis-error"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <AlertCircle className="h-4 w-4" />
              We couldn’t check your submission right now. You can still submit.
            </motion.div>
          )}

          {analysisState === "done" && isChecked && !analysisError && questions.length === 0 && duplicates.length === 0 && (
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
          {isChecked && duplicates.length > 0 && (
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
          {isChecked && questions.length > 0 && (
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
});
