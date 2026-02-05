import { z } from "zod";
import { zodResponseFormat } from "openai/helpers/zod";

import { getOpenAIClient, getOpenAIModel } from "@/lib/llm/client";

type LlmRequestOptions<S extends z.ZodTypeAny> = {
  system: string;
  user: unknown;
  schema: S;
  label: string;
  errorMessage?: string;
};

export async function requestLlmResponse<S extends z.ZodTypeAny>(
  opts: LlmRequestOptions<S>,
): Promise<z.infer<S>> {
  const client = getOpenAIClient();
  const model = getOpenAIModel();

  const res = await client.beta.chat.completions.parse({
    model,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: JSON.stringify(opts.user) },
    ],
    response_format: zodResponseFormat(opts.schema, opts.label),
  });

  const parsed = res.choices[0]?.message?.parsed;
  if (!parsed) {
    const refusal = res.choices[0]?.message?.refusal;
    throw new Error(refusal ?? opts.errorMessage ?? "Failed to parse LLM response");
  }

  return parsed;
}
