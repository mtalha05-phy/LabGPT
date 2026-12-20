import { z } from "zod";

export const MAX_PROMPT_LENGTH = 1500;
export const MIN_PROMPT_LENGTH = 8;

export interface ExamplePrompt {
  id: string;
  label: string;
  shortHint: string;
  prompt: string;
}

export const EXAMPLE_PROMPTS: readonly ExamplePrompt[] = [
  {
    id: "slit-separation",
    label: "Slit Separation vs. Fringe Spacing",
    shortHint: "Inverse law · Δy ∝ 1/d",
    prompt:
      "Investigate how changing the slit separation distance affects interference fringe spacing on a viewing screen in Young's double-slit experiment.",
  },
  {
    id: "wavelength-color",
    label: "Wavelength (Color) Effect",
    shortHint: "Spectral shift · Δy ∝ λ",
    prompt:
      "Explore how shifting monochromatic light from violet to red wavelength changes the spacing and appearance of bright and dark interference fringes.",
  },
  {
    id: "screen-distance",
    label: "Screen Distance Scaling",
    shortHint: "Linear scaling · Δy ∝ L",
    prompt:
      "Design an experiment to verify the linear relationship between slit-to-screen distance and fringe separation under the small-angle approximation.",
  },
];

/** Strip outer LaTeX math delimiters so KaTeX renders equations reliably. */
function stripLatexDelimiters(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith("$$") && cleaned.endsWith("$$") && cleaned.length > 4) {
    cleaned = cleaned.slice(2, -2).trim();
  } else if (cleaned.startsWith("$") && cleaned.endsWith("$") && cleaned.length > 2) {
    cleaned = cleaned.slice(1, -1).trim();
  } else if (cleaned.startsWith("\\[") && cleaned.endsWith("\\]") && cleaned.length > 4) {
    cleaned = cleaned.slice(2, -2).trim();
  } else if (cleaned.startsWith("\\(") && cleaned.endsWith("\\)") && cleaned.length > 4) {
    cleaned = cleaned.slice(2, -2).trim();
  }
  return cleaned;
}

const nonEmptyTrimmed = (min: number, max: number, fieldName: string) =>
  z
    .string()
    .transform((v) => v.trim())
    .pipe(
      z
        .string()
        .min(min, `${fieldName} must be at least ${min} characters.`)
        .max(max, `${fieldName} must be under ${max} characters.`)
    );

const nonEmptyStringList = (minItems: number, maxItems: number, fieldName: string) =>
  z
    .array(z.string())
    .transform((items) => items.map((s) => s.trim()).filter(Boolean))
    .pipe(
      z
        .array(z.string())
        .min(minItems, `${fieldName} must contain at least ${minItems} items.`)
        .max(maxItems, `${fieldName} must contain at most ${maxItems} items.`)
    );

export const ExperimentVariablesSchema = z.object({
  independent: nonEmptyTrimmed(3, 300, "Independent variable"),
  dependent: nonEmptyTrimmed(3, 300, "Dependent variable"),
  controlled: nonEmptyStringList(1, 10, "Controlled variables"),
});

export const ExperimentPlanSchema = z.object({
  title: nonEmptyTrimmed(4, 200, "Title"),
  concept: nonEmptyTrimmed(15, 1500, "Concept"),
  objective: nonEmptyTrimmed(10, 800, "Objective"),
  apparatus: nonEmptyStringList(2, 15, "Apparatus list"),
  variables: ExperimentVariablesSchema,
  governing_equation: z
    .string()
    .transform(stripLatexDelimiters)
    .pipe(z.string().min(3, "Governing equation cannot be empty.").max(300)),
  procedure: nonEmptyStringList(3, 15, "Procedure"),
  assumptions: nonEmptyStringList(2, 10, "Assumptions"),
  expected_observations: nonEmptyStringList(2, 10, "Expected observations"),
});

export const PlanRequestSchema = z.object({
  prompt: z
    .string({ required_error: "Please enter a physics research question or learning objective." })
    .transform((v) => v.trim())
    .pipe(
      z
        .string()
        .min(
          1,
          "Your experiment objective is empty. Enter a question or click one of the example prompts to get started."
        )
        .min(
          MIN_PROMPT_LENGTH,
          "Please provide a slightly more detailed question (for example, which parameter you want to vary and what effect to observe)."
        )
        .max(
          MAX_PROMPT_LENGTH,
          `Please shorten your question to under ${MAX_PROMPT_LENGTH} characters.`
        )
    ),
});

export const PlannerApiResponseSchema = z.object({
  plan: ExperimentPlanSchema,
  isDemoMode: z.boolean(),
  provider: z.enum(["openai", "gemini", "demo"]),
  notice: z.string().nullable(),
  userPrompt: z.string(),
});

export type ExperimentVariables = z.infer<typeof ExperimentVariablesSchema>;
export type ExperimentPlan = z.infer<typeof ExperimentPlanSchema>;
export type PlannerApiResponse = z.infer<typeof PlannerApiResponseSchema>;

export function validatePromptClient(prompt: string): { valid: boolean; error: string | null } {
  const result = PlanRequestSchema.safeParse({ prompt });
  if (result.success) {
    return { valid: true, error: null };
  }
  return {
    valid: false,
    error: result.error.issues[0]?.message ?? "Please enter a valid physics research question.",
  };
}
