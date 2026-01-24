import { createAuthedJsonRoute } from "@/lib/api/create-route";
import { suggestFeedbackType } from "@/lib/llm/categorization";
import { llmTitleDescriptionBodySchema } from "@/lib/validations/schemas";

export const runtime = "nodejs";

export const POST = createAuthedJsonRoute({
  schema: llmTitleDescriptionBodySchema,
  handler: async ({ input }) => {
    const type = await suggestFeedbackType({
      title: input.title,
      description: input.description,
    });

    return { type };
  },
});

