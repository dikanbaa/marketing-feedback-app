import { z } from "zod";
import { zodResponseFormat } from "openai/helpers/zod";

import { getOpenAIClient, getOpenAIModel } from "@/lib/llm/client";

const questionsSchema = z.object({
  questions: z.array(z.string()).describe("0-3 short clarifying questions"),
});

export async function generateClarifyingQuestions(input: {
  title: string;
  description: string;
}) {
  const client = getOpenAIClient();
  const model = getOpenAIModel();

  const system = [
    "You help improve feedback quality by asking clarifying questions.",
    "Ask 0-3 short questions only if needed for engineers to act on the request.",
    "If the feedback is already clear and actionable, return an empty array.",
  ].join(" ");

  const res = await client.beta.chat.completions.parse({
    model,
    temperature: 0.3,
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

