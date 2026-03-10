import { createSelector, createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { AppDispatch, RootState } from "../store";
import type { FeedbackType } from "@/lib/feedback/types";
import type { SuccessSubtype } from "@/lib/feedback/success-subtype";
import type { ClarifyingQuestion } from "@/lib/llm/clarifying-questions";

export type DuplicateItem = {
  id: string;
  title: string;
  description: string;
  confidence: number;
  reason: string;
};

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

type FeedbackFormState = {
  platformSlug: string | null;
  title: string;
  description: string;
  type: FeedbackType;
  successSubtype: SuccessSubtype | null;
  showAiTools: boolean;
  analysisState: "idle" | "analyzing" | "done";
  analysisError: boolean;
  duplicates: DuplicateItem[];
  questions: ClarifyingQuestion[];
  answers: Record<string, string>;
  lastAnalyzedKey: string | null;
};

export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 6000;
export const MAX_CLARIFICATIONS_LENGTH = 6000;

export const buildAnalysisKey = (
  platformSlug: string | null,
  title: string,
  description: string,
) => `${platformSlug ?? ""}\n${title.trim()}\n${description.trim()}`;

const initialState: FeedbackFormState = {
  platformSlug: null,
  title: "",
  description: "",
  type: "OTHER",
  successSubtype: null,
  showAiTools: true,
  analysisState: "idle",
  analysisError: false,
  duplicates: [],
  questions: [],
  answers: {},
  lastAnalyzedKey: null,
};

const feedbackFormSlice = createSlice({
  name: "feedbackForm",
  initialState,
  reducers: {
    initializeForm(
      state,
      action: PayloadAction<{
        platformSlug: string;
        initialTitle?: string;
        initialDescription?: string;
        initialType?: FeedbackType;
        initialSuccessSubtype?: SuccessSubtype | null;
        showAiTools?: boolean;
      }>,
    ) {
      const nextType = action.payload.initialType ?? "OTHER";
      const nextSuccessSubtype = action.payload.initialSuccessSubtype ?? null;
      state.platformSlug = action.payload.platformSlug;
      state.title = action.payload.initialTitle ?? "";
      state.description = action.payload.initialDescription ?? "";
      state.type = nextType;
      state.successSubtype =
        nextType === "SUCCESS" ? (nextSuccessSubtype ?? "SUCCESS_STORY") : null;
      state.showAiTools = action.payload.showAiTools ?? true;
      state.analysisState = "idle";
      state.analysisError = false;
      state.duplicates = [];
      state.questions = [];
      state.answers = {};
      state.lastAnalyzedKey = null;
    },
    resetForm() {
      return initialState;
    },
    setTitle(state, action: PayloadAction<string>) {
      state.title = action.payload;
    },
    setDescription(state, action: PayloadAction<string>) {
      state.description = action.payload;
    },
    setType(state, action: PayloadAction<FeedbackType>) {
      state.type = action.payload;
      state.successSubtype =
        action.payload === "SUCCESS" ? state.successSubtype ?? "SUCCESS_STORY" : null;
      if (action.payload === "SUCCESS") {
        state.questions = [];
        state.answers = {};
      }
    },
    setSuccessSubtype(state, action: PayloadAction<SuccessSubtype | null>) {
      state.successSubtype = action.payload;
    },
    setAnalysisState(state, action: PayloadAction<FeedbackFormState["analysisState"]>) {
      state.analysisState = action.payload;
    },
    setAnalysisError(state, action: PayloadAction<boolean>) {
      state.analysisError = action.payload;
    },
    setDuplicates(state, action: PayloadAction<DuplicateItem[]>) {
      state.duplicates = action.payload;
    },
    setQuestions(state, action: PayloadAction<ClarifyingQuestion[]>) {
      state.questions = action.payload;
      const next: Record<string, string> = {};
      for (const q of action.payload) {
        next[q.question] = state.answers[q.question] ?? "";
      }
      state.answers = next;
    },
    setLastAnalyzedKey(state, action: PayloadAction<string | null>) {
      state.lastAnalyzedKey = action.payload;
    },
    setAnswer(state, action: PayloadAction<{ question: string; value: string }>) {
      state.answers[action.payload.question] = action.payload.value;
    },
    toggleChoice(state, action: PayloadAction<{ question: string; choice: string }>) {
      const current = state.answers[action.payload.question] ?? "";
      state.answers[action.payload.question] = current === action.payload.choice ? "" : action.payload.choice;
    },
    invalidateAnalysis(state, action: PayloadAction<string>) {
      if (!state.showAiTools) return;
      if (state.lastAnalyzedKey === action.payload) return;
      if (!state.lastAnalyzedKey && state.analysisState !== "analyzing") return;
      state.analysisState = "idle";
      state.analysisError = false;
      state.duplicates = [];
      state.questions = [];
      state.lastAnalyzedKey = null;
    },
  },
});

export const {
  initializeForm,
  resetForm,
  setTitle,
  setDescription,
  setType,
  setSuccessSubtype,
  setAnalysisState,
  setAnalysisError,
  setDuplicates,
  setQuestions,
  setLastAnalyzedKey,
  setAnswer,
  toggleChoice,
  invalidateAnalysis,
} = feedbackFormSlice.actions;

export type { FeedbackType };

export const selectFeedbackFormState = (state: RootState) => state.feedbackForm;

export const selectFeedbackFormCheckState = createSelector(
  [selectFeedbackFormState],
  (form): FeedbackFormCheckState => {
    const analysisKey = buildAnalysisKey(form.platformSlug, form.title, form.description);
    const titleLength = form.title.trim().length;
    const descriptionLength = form.description.trim().length;
    const canAnalyze = titleLength > 0 && descriptionLength > 0;
    const isChecked = !form.showAiTools || (canAnalyze && form.lastAnalyzedKey === analysisKey);

    return {
      maxTitleLength: MAX_TITLE_LENGTH,
      maxDescriptionLength: MAX_DESCRIPTION_LENGTH,
      titleLength,
      descriptionLength,
      canAnalyze,
      isAnalyzing: form.analysisState === "analyzing",
      isChecked,
      hasCheckError: isChecked && form.analysisError,
      duplicatesCount: isChecked ? form.duplicates.length : 0,
      questionsCount: isChecked ? form.questions.length : 0,
    };
  },
);

export const runAnalysis =
  () => async (dispatch: AppDispatch, getState: () => RootState) => {
    const state = selectFeedbackFormState(getState());
    if (!state.showAiTools) return null;

    const analysisKey = buildAnalysisKey(state.platformSlug, state.title, state.description);
    const title = state.title.trim();
    const description = state.description.trim();
    const canAnalyze = title.length > 0 && description.length > 0;

    if (!canAnalyze || !state.platformSlug) return null;

    dispatch(setAnalysisState("analyzing"));
    dispatch(setAnalysisError(false));

    try {
      const shouldClarify = state.type !== "SUCCESS";
      const [dupesRes, categorizeRes, clarifyRes] = await Promise.all([
        fetch("/api/llm/duplicates", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            platformSlug: state.platformSlug,
            title,
            description,
          }),
        }),
        fetch("/api/llm/categorize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title, description }),
        }),
        shouldClarify
          ? fetch("/api/llm/clarify", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ title, description, type: state.type }),
            })
          : Promise.resolve(null),
      ]);

      const dupesJson = dupesRes.ok
        ? ((await dupesRes.json()) as { duplicates?: DuplicateItem[] })
        : {};
      const categorizeJson = categorizeRes.ok
        ? ((await categorizeRes.json()) as { type?: FeedbackType })
        : {};
      const clarifyJson = clarifyRes && clarifyRes.ok
        ? ((await clarifyRes.json()) as { questions?: ClarifyingQuestion[] })
        : {};

      const latest = selectFeedbackFormState(getState());
      const latestKey = buildAnalysisKey(latest.platformSlug, latest.title, latest.description);
      if (latestKey !== analysisKey) return null;

      const nextDuplicates = Array.isArray(dupesJson.duplicates) ? dupesJson.duplicates : [];
      const nextType = categorizeJson.type && latest.type === "OTHER" ? categorizeJson.type : latest.type;
      const rawQuestions = Array.isArray(clarifyJson.questions) ? clarifyJson.questions : [];
      const nextQuestions = nextType === "SUCCESS" ? [] : rawQuestions;

      if (categorizeJson.type && latest.type === "OTHER") {
        dispatch(setType(categorizeJson.type));
      }

      dispatch(setDuplicates(nextDuplicates));
      dispatch(setQuestions(nextQuestions));
      dispatch(setLastAnalyzedKey(analysisKey));
      dispatch(setAnalysisState("done"));

      return selectFeedbackFormCheckState(getState());
    } catch {
      const latest = selectFeedbackFormState(getState());
      const latestKey = buildAnalysisKey(latest.platformSlug, latest.title, latest.description);
      if (latestKey !== analysisKey) return null;

      dispatch(setLastAnalyzedKey(analysisKey));
      dispatch(setAnalysisError(true));
      dispatch(setAnalysisState("done"));

      return selectFeedbackFormCheckState(getState());
    }
  };

export default feedbackFormSlice.reducer;
