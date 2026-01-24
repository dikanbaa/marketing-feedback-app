import { createAuthedJsonRoute } from "@/lib/api/create-route";
import { generateClarifyingQuestions, type ClarifyingQuestion } from "@/lib/llm/clarifying-questions";
import { llmTitleDescriptionBodySchema } from "@/lib/validations/schemas";

export const runtime = "nodejs";

export const POST = createAuthedJsonRoute({
  schema: llmTitleDescriptionBodySchema,
  handler: async ({ input }) => {
    const questions: ClarifyingQuestion[] = await generateClarifyingQuestions({
      title: input.title,
      description: input.description,
    });

    return { questions };
  },
});
