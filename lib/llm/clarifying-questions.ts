import { z } from "zod";
import { zodResponseFormat } from "openai/helpers/zod";

import { getOpenAIClient, getOpenAIModel } from "@/lib/llm/client";

const questionSchema = z.object({
  question: z.string().describe("The clarifying question to ask"),
  type: z.enum(["text", "choice"]).describe("Whether this is a free-text or multiple-choice question"),
  choices: z
    .array(z.string())
    .optional()
    .describe("For choice type: 2-5 short answer options"),
});

const questionsSchema = z.object({
  questions: z
    .array(questionSchema)
    .describe("0-3 clarifying questions, only if needed to make the feedback actionable"),
});

export type ClarifyingQuestion = z.infer<typeof questionSchema>;

export async function generateClarifyingQuestions(input: {
  title: string;
  description: string;
}): Promise<ClarifyingQuestion[]> {
  const client = getOpenAIClient();
  const model = getOpenAIModel();

  const system = [
    "You help improve feedback quality by asking clarifying questions.",
    "Ask 0-3 questions ONLY if truly needed for engineers or product managers to act on the request.",
    "If the feedback is already clear and actionable, return an empty array.",
    "Use 'choice' type when there are clear categorical answers (e.g. browser, frequency, severity).",
    "Use 'text' type when the answer requires explanation.",
    "Keep questions concise and choices short (2-4 words each).",
  ].join(" ");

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
    response_format: zodResponseFormat(questionsSchema, "clarifying_questions"),
  });

  const parsed = res.choices[0]?.message?.parsed;
  if (!parsed) {
    const refusal = res.choices[0]?.message?.refusal;
    throw new Error(refusal ?? "Failed to generate clarifying questions");
  }

  return parsed.questions.slice(0, 3);
}
