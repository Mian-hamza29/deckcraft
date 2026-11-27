import OpenAI from "openai";

const rawOpenAIKey = () => process.env.OPENAI_API_KEY?.trim() || "";
const rawGeminiKey = () => process.env.GEMINI_API_KEY?.trim() || "";
const rawUnsplashKey = () => process.env.UNSPLASH_ACCESS_KEY?.trim() || "";

export function hasOpenAIKey(): boolean {
  return rawOpenAIKey().startsWith("sk-");
}

export function hasGeminiKey(): boolean {
  return rawGeminiKey().length > 0;
}

export function useUnsplash(): boolean {
  // OpenAI key na hone par direct Unsplash image engine allow karein
  return !hasOpenAIKey() || process.env.IMAGE_PROVIDER === "unsplash";
}

export const TEXT_MODEL = hasOpenAIKey()
  ? process.env.OPENAI_TEXT_MODEL || "gpt-4o"
  : process.env.GEMINI_MODEL || "gemini-3.8-flash";

export const IMAGE_MODEL = useUnsplash() ? "unsplash" : process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";

export function hasKey(): boolean {
  return hasOpenAIKey() || hasGeminiKey();
}

export function hasImageKey(): boolean {
  return true;
}

let client: OpenAI | null = null;
export function openai(): OpenAI {
  if (!hasOpenAIKey()) {
    throw new ApiError(
      503,
      "OPENAI_API_KEY is not set on the server. Add a valid sk-... key to .env.local and restart.",
    );
  }
  if (!client) client = new OpenAI({ apiKey: rawOpenAIKey() });
  return client;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Turn any thrown error into a safe, readable message for the client. */
export function errorResponse(e: unknown): Response {
  if (e instanceof ApiError) {
    return Response.json({ error: e.message }, { status: e.status });
  }
  const anyE = e as { status?: number; message?: string; code?: string };
  const status = typeof anyE?.status === "number" ? anyE.status : 500;
  let message = anyE?.message || "Unexpected server error.";
  if (status === 401) message = "The AI API key was rejected. Check your .env.local keys.";
  else if (status === 429) message = "AI rate limit or quota reached. Please try again shortly.";
  else if (anyE?.code === "content_policy_violation" || /safety|moderation/i.test(message))
    message = "The image request was blocked by the provider's safety system.";
  return Response.json({ error: message }, { status: status >= 400 && status < 600 ? status : 500 });
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-pro-latest",
];

async function callGeminiModel(model: string, key: string, system: string, user: string, temperature: number) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature, responseMimeType: "application/json" },
    }),
  });
  return res;
}

async function chatGeminiJSON(system: string, user: string, temperature: number): Promise<unknown> {
  const key = rawGeminiKey();
  const preferredModel = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const models = [preferredModel, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== preferredModel)];

  let lastErr = "";
  for (const model of models) {
    const res = await callGeminiModel(model, key, system, user, temperature);

    if (res.status === 401 || res.status === 403) {
      throw new ApiError(401, "The Gemini API key was rejected. Check GEMINI_API_KEY.");
    }
    if (res.status === 429 || res.status === 503) {
      // try next model
      const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      lastErr = err.error?.message || `Model ${model} unavailable (${res.status}).`;
      continue;
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      lastErr = err.error?.message || `Gemini API error (${res.status}).`;
      continue;
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!rawText) { lastErr = "Gemini returned an empty response."; continue; }

    const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try {
      return JSON.parse(cleaned);
    } catch {
      lastErr = "Gemini returned malformed JSON.";
      continue;
    }
  }

  throw new ApiError(503, lastErr || "All Gemini models are currently unavailable. Please try again later.");
}

/** Call the chat model (OpenAI or Gemini) and parse a JSON object response. */
export async function chatJSON(system: string, user: string, temperature = 0.7): Promise<unknown> {
  if (hasOpenAIKey()) {
    const res = await openai().chat.completions.create({
      model: process.env.OPENAI_TEXT_MODEL || "gpt-4o",
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    });
    const text = res.choices[0]?.message?.content;
    if (!text) throw new ApiError(502, "The AI returned an empty response.");
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError(502, "The AI returned malformed JSON. Please try again.");
    }
  }

  if (hasGeminiKey()) {
    return chatGeminiJSON(system, user, temperature);
  }

  throw new ApiError(
    503,
    "No AI text API key is configured. Set GEMINI_API_KEY or a valid OPENAI_API_KEY in .env.local and restart.",
  );
}