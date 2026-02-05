import { z } from "zod";

import { requestLlmResponse } from "@/lib/llm/request";

const duplicatesSchema = z.object({
  duplicates: z.array(
    z.object({
      id: z.string().describe("The ID of the duplicate candidate"),
      confidence: z.number().describe("Confidence score from 0 to 1"),
      reason: z.string().describe("Brief explanation of why this is a duplicate"),
    })
  ),
});

export async function detectDuplicates(input: {
  title: string;
  description: string;
  candidates: Array<{ id: string; title: string; description: string }>;
}) {
  const system = [
    "You help detect duplicate feedback/ideas.",
    "Only include candidates that are likely duplicates of the new item.",
    "Confidence is 0..1 where 1 means definitely a duplicate.",
    "If no candidates are duplicates, return an empty array.",
  ].join(" ");

  const user = {
    newItem: { title: input.title, description: input.description },
    candidates: input.candidates,
  };

  const parsed = await requestLlmResponse({
    system,
    user,
    schema: duplicatesSchema,
    label: "duplicate_detection",
    errorMessage: "Failed to detect duplicates",
  });

  return parsed.duplicates.slice(0, 5);
}

