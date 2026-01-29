import { z } from "zod";
import { zodResponseFormat } from "openai/helpers/zod";

import { getOpenAIClient, getOpenAIModel } from "@/lib/llm/client";

const typeSchema = z.object({
  type: z.enum(["BUG", "FEATURE", "IMPROVEMENT", "SUCCESS", "OTHER"]),
});

export async function suggestFeedbackType(input: {
  title: string;
  description: string;
}) {
  const client = getOpenAIClient();
  const model = getOpenAIModel();

  const system =
    "Categorize feedback into one of BUG, FEATURE, IMPROVEMENT, SUCCESS, or OTHER. Use SUCCESS for praise, wins, delivered value, time saved, best feature highlights, or tips for success.";

  const res = await client.beta.chat.completions.parse({
    model,
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content: JSON.stringify({
          title: input.title,
          description: input.description,
        }),
      },
    ],
    response_format: zodResponseFormat(typeSchema, "feedback_type"),
  });

  const parsed = res.choices[0]?.message?.parsed;
  if (!parsed) {
    const refusal = res.choices[0]?.message?.refusal;
    throw new Error(refusal ?? "Failed to categorize feedback");
  }

  return parsed.type;
}

