"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, Check, Lightbulb, Loader2, MessageSquare, Sparkles, Trophy } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CharacterCountField } from "@/components/ui/character-count-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MentionsTextarea } from "@/components/ui/mentions-textarea";
import { SelectableCardOption } from "@/components/ui/selectable-card-option";
import { FileUpload } from "@/components/feedback/file-upload";
import { SuccessSubtypeOption } from "@/components/feedback/success-subtype-badge";
import { FadeIn } from "@/components/ui/animated-container";
import { SUCCESS_SUBTYPE_OPTIONS, type SuccessSubtype } from "@/lib/feedback/success-subtype";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  buildAnalysisKey,
  initializeForm,
  invalidateAnalysis,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_CLARIFICATIONS_LENGTH,
  resetForm,
  selectFeedbackFormCheckState,
  selectFeedbackFormState,
  setAnswer,
  setDescription,
  setSuccessSubtype,
  setTitle,
  setType,
  toggleChoice,
  type FeedbackType,
} from "@/lib/store/slices/feedback-form-slice";

const feedbackTypes = [
  { value: "BUG", label: "Report a Bug", icon: AlertCircle, color: "text-type-bug" },
  { value: "FEATURE", label: "Suggest a new Feature", icon: Lightbulb, color: "text-type-feature" },
  { value: "IMPROVEMENT", label: "Suggest An Improvement to an Existing Feature", icon: Sparkles, color: "text-type-improvement" },
  { value: "SUCCESS", label: "Tell us what’s working", icon: Trophy, color: "text-type-success" },
  { value: "OTHER", label: "Give Us Other Feedback", icon: MessageSquare, color: "text-type-other" },
] as const;

const ANALYSIS_STEPS = [
  "Scanning for similar feedback",
  "Looking for clarity boosts",
  "Categorizing your idea",
  "Putting a tidy bow on it",
] as const;

type FeedbackFormProps = {
  platformSlug: string;
  onFilesChange?: (files: File[]) => void;
  showValidation?: boolean;
  initialTitle?: string;
  initialType?: FeedbackType;
  initialSuccessSubtype?: SuccessSubtype | null;
  initialDescription?: string;
  showAiTools?: boolean;
  showScreenshots?: boolean;
  showTypeOptions?: boolean;
  fieldErrors?: Record<string, string[]>;
};

export function FeedbackForm(props: FeedbackFormProps) {
  const {
    platformSlug,
    onFilesChange,
    showValidation = false,
    initialTitle = "",
    initialType = "OTHER",
    initialSuccessSubtype = null,
    initialDescription = "",
    showAiTools = true,
    showScreenshots = true,
    showTypeOptions = true,
    fieldErrors = {},
  } = props;

  const dispatch = useAppDispatch();
  const formState = useAppSelector(selectFeedbackFormState);
  const checkState = useAppSelector(selectFeedbackFormCheckState);

  const isHydrated = formState.platformSlug === platformSlug;
  const title = isHydrated ? formState.title : initialTitle;
  const description = isHydrated ? formState.description : initialDescription;
  const type = isHydrated ? formState.type : initialType;
  const successSubtype = isHydrated ? formState.successSubtype : initialSuccessSubtype;
  const aiEnabled = isHydrated ? formState.showAiTools : showAiTools;
  const analysisState = isHydrated ? formState.analysisState : "idle";
  const analysisError = isHydrated ? formState.analysisError : false;
  const duplicates = isHydrated ? formState.duplicates : [];
  const questions = React.useMemo(
    () => (isHydrated ? formState.questions : []),
    [isHydrated, formState.questions]
  );
  const answers = React.useMemo(
    () => (isHydrated ? formState.answers : {}),
    [isHydrated, formState.answers]
  );

  const [analysisStepIndex, setAnalysisStepIndex] = React.useState(0);

  const computedCheckState = isHydrated
    ? checkState
    : {
        maxTitleLength: MAX_TITLE_LENGTH,
        maxDescriptionLength: MAX_DESCRIPTION_LENGTH,
        titleLength: title.trim().length,
        descriptionLength: description.trim().length,
        canAnalyze: title.trim().length > 0 && description.trim().length > 0,
        isAnalyzing: false,
        isChecked: !aiEnabled,
        hasCheckError: false,
        duplicatesCount: 0,
        questionsCount: 0,
      };

  const { titleLength, descriptionLength, isChecked } = computedCheckState;

  const titleMissing = computedCheckState.titleLength === 0;
  const descriptionMissing = computedCheckState.descriptionLength === 0;

  React.useEffect(() => {
    dispatch(
      initializeForm({
        platformSlug,
        initialTitle,
        initialDescription,
        initialType,
        initialSuccessSubtype,
        showAiTools,
      }),
    );
    return () => {
      dispatch(resetForm());
    };
  }, [dispatch, platformSlug, initialTitle, initialDescription, initialType, initialSuccessSubtype, showAiTools]);

  function handleFilesChange(files: File[]) {
    onFilesChange?.(files);
  }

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
  const clarificationsLength = clarifications.length;

  const analysisStep = ANALYSIS_STEPS[analysisStepIndex % ANALYSIS_STEPS.length];

  return (
    <div className="space-y-6">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="successSubtype" value={successSubtype ?? ""} />

      <FadeIn delay={0.1} className="space-y-2">
        <CharacterCountField
          label="Title"
          count={titleLength}
          max={MAX_TITLE_LENGTH}
          countClassName={
            showValidation && titleMissing ? "text-destructive" : fieldErrors.title ? "text-destructive" : undefined
          }
        >
          <Input
            name="title"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            aria-invalid={(showValidation && titleMissing) || !!fieldErrors.title}
            aria-describedby={(showValidation && titleMissing) || fieldErrors.title ? "title-error" : undefined}
            onChange={(e) => {
              const next = e.target.value;
              dispatch(invalidateAnalysis(buildAnalysisKey(platformSlug, next, description)));
              dispatch(setTitle(next));
            }}
            placeholder="Add bulk export to the Customer Portal"
            className="transition-shadow focus:shadow-md focus:shadow-primary/5"
            required
          />
        </CharacterCountField>
        {fieldErrors.title ? (
          fieldErrors.title.map((msg) => (
            <div key={msg} id="title-error" role="alert" className="text-xs text-destructive">{msg}</div>
          ))
        ) : showValidation && titleMissing ? (
          <div id="title-error" role="alert" className="text-xs text-destructive">Required</div>
        ) : null}
      </FadeIn>

       {showTypeOptions && (
         <FadeIn delay={0.15} className="space-y-2">
           <label id="feedback-type-label" className="text-sm font-medium">Type</label>
           <div role="radiogroup" aria-labelledby="feedback-type-label" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {feedbackTypes.map((t) => {
              const isSelected = type === t.value;
              const Icon = t.icon;
              return (
                <SelectableCardOption
                  key={t.value}
                  isSelected={isSelected}
                  onSelect={() => dispatch(setType(t.value))}
                  className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium"
                  selectedClassName="border-primary bg-primary/5 text-primary"
                  unselectedClassName="border-border bg-card hover:border-primary/30 hover:bg-primary/5"
                  indicatorId="type-indicator"
                  indicatorClassName="absolute inset-0 rounded-lg border-2 border-primary"
                  indicatorTransition={{ type: "spring", stiffness: 400, damping: 30 }}
                >
                  {Icon && (
                    <Icon
                      className={`h-5 w-5 shrink-0 ${isSelected ? t.color : "text-muted-foreground"}`}
                    />
                  )}
                  <span>{t.label}</span>
                </SelectableCardOption>
              );
            })}
          </div>
        </FadeIn>
      )}

      {type === "SUCCESS" && (
        <FadeIn delay={0.18} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="sr-only">Success type</span>
            <span className="text-xs text-muted-foreground">
              Pick the highlight
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {SUCCESS_SUBTYPE_OPTIONS.map((option) => (
              <SuccessSubtypeOption
                key={option.value}
                subtype={option.value}
                isSelected={successSubtype === option.value}
                onSelect={(value) => dispatch(setSuccessSubtype(value))}
              />
            ))}
          </div>
          {fieldErrors.successSubtype && (
            <div className="space-y-1">
              {fieldErrors.successSubtype.map((msg) => (
                <div key={msg} className="text-xs text-destructive">{msg}</div>
              ))}
            </div>
          )}
        </FadeIn>
      )}

      <FadeIn delay={0.2} className="space-y-2">
        <CharacterCountField
          label="Description"
          count={descriptionLength}
          max={MAX_DESCRIPTION_LENGTH}
          countClassName={
            showValidation && descriptionMissing ? "text-destructive" : fieldErrors.description ? "text-destructive" : undefined
          }
        >
          <MentionsTextarea
            name="description"
            value={description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            ariaInvalid={(showValidation && descriptionMissing) || !!fieldErrors.description}
            ariaDescribedBy={(showValidation && descriptionMissing) || fieldErrors.description ? "description-error" : undefined}
            onChange={(next) => {
              dispatch(invalidateAnalysis(buildAnalysisKey(platformSlug, title, next)));
              dispatch(setDescription(next));
            }}
            placeholder="What are you trying to do? What's the expected behavior? Include steps if helpful."
            className="transition-shadow focus-within:shadow-md focus-within:shadow-primary/5"
            required
          />
        </CharacterCountField>
        {fieldErrors.description ? (
          fieldErrors.description.map((msg) => (
            <div key={msg} id="description-error" role="alert" className="text-xs text-destructive">{msg}</div>
          ))
        ) : showValidation && descriptionMissing ? (
          <div id="description-error" role="alert" className="text-xs text-destructive">Required</div>
        ) : null}
      </FadeIn>

      {showScreenshots && (
        <FadeIn delay={0.22}>
          <FileUpload onChange={handleFilesChange} />
        </FadeIn>
      )}

      {aiEnabled && (
        <div role="status" aria-live="polite" aria-atomic="true">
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
        </div>
      )}

      {aiEnabled && (
        <AnimatePresence mode="wait">
          {isChecked && duplicates.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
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
                    <Dialog key={d.id}>
                      <motion.div
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="rounded-lg border bg-card p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <DialogTrigger asChild>
                            <button
                              type="button"
                              className="font-medium text-primary underline-offset-4 hover:underline"
                            >
                              {d.title}
                            </button>
                          </DialogTrigger>
                          <span className="text-xs font-medium text-muted-foreground">
                            {(d.confidence * 100).toFixed(0)}% match
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{d.reason}</p>
                      </motion.div>
                      <DialogContent className="sm:max-w-xl">
                        <DialogHeader>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <DialogTitle className="text-base">{d.title}</DialogTitle>
                            <span className="text-xs font-medium text-muted-foreground">
                              {(d.confidence * 100).toFixed(0)}% match
                            </span>
                          </div>
                          <DialogDescription>{d.reason}</DialogDescription>
                        </DialogHeader>
                        <div className="max-h-60 overflow-y-auto rounded-md border border-border/60 bg-muted/40 p-3 text-sm text-foreground/90 whitespace-pre-wrap">
                          {d.description}
                        </div>
                        <DialogFooter>
                          <DialogClose asChild>
                            <Button type="button" variant="outline">
                              Close
                            </Button>
                          </DialogClose>
                          <Button asChild>
                            <Link href={`/feedback/${d.id}`}>Open feedback</Link>
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  ))}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {aiEnabled && (
        <AnimatePresence mode="wait">
          {isChecked && questions.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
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
                    These help us understand your request better, but feel free to skip any.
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
                        <div role="radiogroup" aria-label={q.question} className="flex flex-wrap gap-2">
                          {q.choices.map((choice) => {
                            const isSelected = answers[q.question] === choice;
                            return (
                              <button
                                key={choice}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() =>
                                  dispatch(
                                    toggleChoice({
                                      question: q.question,
                                      choice,
                                    }),
                                  )
                                }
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
                          onChange={(e) =>
                            dispatch(
                              setAnswer({
                                question: q.question,
                                value: e.target.value,
                              }),
                            )
                          }
                          placeholder="Your answer (optional)"
                          className="transition-shadow focus:shadow-md focus:shadow-primary/5"
                        />
                      )}
                    </motion.div>
                  ))}
                </CardContent>
                {clarificationsLength > 0 && (
                  <div className="px-6 pb-4">
                    <div className="flex items-center justify-end">
                      <span className={`text-xs ${clarificationsLength > MAX_CLARIFICATIONS_LENGTH ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                        {clarificationsLength.toLocaleString()}/{MAX_CLARIFICATIONS_LENGTH.toLocaleString()}
                      </span>
                    </div>
                    {fieldErrors.clarifications?.map((msg) => (
                      <div key={msg} className="text-xs text-destructive mt-1">{msg}</div>
                    ))}
                  </div>
                )}
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {aiEnabled && <input type="hidden" name="clarifications" value={clarifications} />}
    </div>
  );
}
