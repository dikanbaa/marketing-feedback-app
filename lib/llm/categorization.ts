import { z } from "zod";

import { feedbackTypeSchema } from "@/lib/feedback/types";
import { requestLlmResponse } from "@/lib/llm/request";

const typeSchema = z.object({
  type: feedbackTypeSchema,
});

export async function suggestFeedbackType(input: {
  title: string;
  description: string;
}) {
  const system =
    "Categorize feedback into one of BUG, FEATURE, IMPROVEMENT, SUCCESS, or OTHER. Use SUCCESS for praise, wins, delivered value, time saved, best feature highlights, or tips for success.";

  const parsed = await requestLlmResponse({
    system,
    user: { title: input.title, description: input.description },
    schema: typeSchema,
    label: "feedback_type",
    errorMessage: "Failed to categorize feedback",
  });

  return parsed.type;
}

