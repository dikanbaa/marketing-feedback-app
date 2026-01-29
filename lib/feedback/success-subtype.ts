export const SUCCESS_SUBTYPES = [
  "SUCCESS_STORY",
  "TIME_SAVED",
  "BEST_FEATURE",
  "TIPS",
  "OTHER",
] as const;

export type SuccessSubtype = (typeof SUCCESS_SUBTYPES)[number];

export const SUCCESS_SUBTYPE_OPTIONS = [
  { value: "SUCCESS_STORY", label: "Success story" },
  { value: "TIME_SAVED", label: "Time saved" },
  { value: "BEST_FEATURE", label: "Best feature" },
  { value: "TIPS", label: "Tips for success" },
  { value: "OTHER", label: "Other" },
] as const satisfies Array<{ value: SuccessSubtype; label: string }>;

export const SUCCESS_SUBTYPE_LABELS: Record<SuccessSubtype, string> = {
  SUCCESS_STORY: "Success story",
  TIME_SAVED: "Time saved",
  BEST_FEATURE: "Best feature",
  TIPS: "Tips for success",
  OTHER: "Other",
};
