import { generateText, Output } from "ai";
import { z } from "zod";
import { ComponentSchema } from "#shared/schemas/component";

const FixRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(10_000),
  code: z.string().min(1).max(50_000),
  errors: z.array(z.string().max(2000)).min(1).max(20),
});

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, FixRequestSchema.parse);

  const result = await generateText({
    model: useModel(),
    output: Output.object({ schema: ComponentSchema }),
    system: GENERATE_COMPONENT_SYSTEM_PROMPT,
    prompt: buildFixPrompt(input),
  });

  return result.output;
});
