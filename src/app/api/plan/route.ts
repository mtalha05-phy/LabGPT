import { NextResponse } from "next/server";

import { selectDemoPlan } from "@/lib/demoPlans";
import {
  ExperimentPlanSchema,
  PlanRequestSchema,
  type ExperimentPlan,
  type PlannerApiResponse,
} from "@/lib/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";
const LLM_TIMEOUT_MS = 20_000;

const SYSTEM_INSTRUCTION = `You are LabGPT, a careful physics laboratory design assistant.
Your current MVP scope is Young's Double-Slit Interference (idealized far-field, small-angle model).

STRICT RULES:
1. Interpret the user's physics objective and return ONLY conceptual experiment guidance.
2. Do NOT perform numerical calculations, generate simulated intensity datasets, or invent measured data.
3. Return ONLY a valid JSON object matching the exact schema below—no markdown fences or commentary.
4. Write \`governing_equation\` as a clean LaTeX expression WITHOUT surrounding \`$\` or \`$$\` delimiters.
5. Keep all observations qualitative and physically accurate (no fabricated numeric results).

Required JSON schema:
{
  "title": "Concise experiment title (string)",
  "concept": "Clear conceptual explanation of the underlying wave-optics principle (string)",
  "objective": "Specific, testable learning objective tailored to the user's question (string)",
  "apparatus": ["Item 1", "Item 2", ...],
  "variables": {
    "independent": "Primary variable changed in the investigation (string)",
    "dependent": "Observable outcome measured/tracked (string)",
    "controlled": ["Controlled parameter 1", "Controlled parameter 2", ...]
  },
  "governing_equation": "\\\\Delta y = \\\\frac{\\\\lambda L}{d}",
  "procedure": ["Step 1 ...", "Step 2 ...", "Step 3 ...", ...],
  "assumptions": ["Assumption 1", "Assumption 2", ...],
  "expected_observations": ["Qualitative observation 1", "Qualitative observation 2", ...]
}`;

function detectProvider(): { provider: "openai" | "gemini"; apiKey: string } | null {
  const override = (process.env.LABGPT_LLM_PROVIDER ?? "").trim().toLowerCase();
  const openaiKey = process.env.OPENAI_API_KEY?.trim() || "";
  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";

  if (override === "openai") {
    return openaiKey ? { provider: "openai", apiKey: openaiKey } : null;
  }
  if (override === "gemini") {
    return geminiKey ? { provider: "gemini", apiKey: geminiKey } : null;
  }
  if (openaiKey) return { provider: "openai", apiKey: openaiKey };
  if (geminiKey) return { provider: "gemini", apiKey: geminiKey };
  return null;
}

function extractJsonObject(rawText: string): unknown {
  let text = rawText.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      throw new Error("Upstream LLM response did not contain a valid JSON object.");
    }
    return JSON.parse(text.slice(start, end + 1));
  }
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callOpenAI(userPrompt: string, apiKey: string): Promise<ExperimentPlan> {
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  const response = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_INSTRUCTION },
        {
          role: "user",
          content: `Design a qualitative Young's double-slit virtual experiment plan for this student objective:\n\n${userPrompt}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API returned HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned an empty completion.");
  }

  const parsedJson = extractJsonObject(content);
  return ExperimentPlanSchema.parse(parsedJson);
}

async function callGemini(userPrompt: string, apiKey: string): Promise<ExperimentPlan> {
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const response = await fetchWithTimeout(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Design a qualitative Young's double-slit virtual experiment plan for this student objective:\n\n${userPrompt}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsedJson = extractJsonObject(text);
  return ExperimentPlanSchema.parse(parsedJson);
}

function buildDemoResponse(userPrompt: string, reason?: string): PlannerApiResponse {
  const { plan, isOffTopic } = selectDemoPlan(userPrompt);
  let notice =
    reason ??
    "Demo mode active: no server-side LLM API key is configured, so LabGPT served a curated Young's double-slit experiment plan. All physics calculations and graphs remain live and deterministic.";
  if (isOffTopic && !reason) {
    notice += " Note: This MVP currently simulates Young's Double-Slit Interference only.";
  }

  return {
    plan,
    isDemoMode: true,
    provider: "demo",
    notice,
    userPrompt,
  };
}

export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload. Please submit a valid physics research question." },
      { status: 400 }
    );
  }

  const validation = PlanRequestSchema.safeParse(rawBody);
  if (!validation.success) {
    return NextResponse.json(
      { error: validation.error.issues[0]?.message ?? "Please enter a valid objective." },
      { status: 400 }
    );
  }

  const userPrompt = validation.data.prompt;
  const detected = detectProvider();

  if (!detected) {
    return NextResponse.json(buildDemoResponse(userPrompt), { status: 200 });
  }

  try {
    const plan =
      detected.provider === "openai"
        ? await callOpenAI(userPrompt, detected.apiKey)
        : await callGemini(userPrompt, detected.apiKey);

    const payload: PlannerApiResponse = {
      plan,
      isDemoMode: false,
      provider: detected.provider,
      notice: null,
      userPrompt,
    };
    return NextResponse.json(payload, { status: 200 });
  } catch {
    return NextResponse.json(
      buildDemoResponse(
        userPrompt,
        `Demo mode active: the live AI provider (${detected.provider}) could not complete or validate the request, so LabGPT safely served a curated Young's double-slit experiment plan.`
      ),
      { status: 200 }
    );
  }
}
