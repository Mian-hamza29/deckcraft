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
  : process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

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

/** Turn any thrown error into a readable error message. */
export function errorMessage(e: unknown): { status: number; message: string } {
  if (e instanceof ApiError) {
    return { status: e.status, message: e.message };
  }
  const anyE = e as { status?: number; message?: string; code?: string };
  const rawStatus = typeof anyE?.status === "number" ? anyE.status : 500;
  const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  let message = anyE?.message || "Unexpected server error.";
  if (status === 401) message = "The AI API key was rejected. Check your .env.local keys.";
  else if (status === 429) message = "AI rate limit or quota reached. Please try again shortly.";
  else if (anyE?.code === "content_policy_violation" || /safety|moderation/i.test(message))
    message = "The image request was blocked by the provider's safety system.";
  return { status, message };
}

/** Turn any thrown error into a safe, readable message for the client. */
export function errorResponse(e: unknown): Response {
  const { status, message } = errorMessage(e);
  return Response.json({ error: message }, { status });
}

/**
 * Stream leading whitespace keepalives so Vercel Edge/Serverless never hits a
 * gateway timeout while waiting on an LLM response, then emit the JSON payload.
 */
export function streamJSON(work: () => Promise<unknown>): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(enc.encode(" "));
      const ping = setInterval(() => {
        try {
          controller.enqueue(enc.encode(" "));
        } catch {
          clearInterval(ping);
        }
      }, 2000);
      try {
        const data = await work();
        clearInterval(ping);
        controller.enqueue(enc.encode(JSON.stringify(data)));
      } catch (e) {
        clearInterval(ping);
        const { message } = errorMessage(e);
        controller.enqueue(enc.encode(JSON.stringify({ error: message })));
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const GEMINI_FAST_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.6-flash",
];

const NO_THINKING_MODELS = new Set(["gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-3.5-flash"]);

async function callGeminiOnce(
  model: string,
  key: string,
  system: string,
  user: string,
  temperature: number,
  signal: AbortSignal,
): Promise<unknown> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const useNoThink = NO_THINKING_MODELS.has(model);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature,
        responseMimeType: "application/json",
        ...(useNoThink ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new ApiError(401, "The Gemini API key was rejected. Check GEMINI_API_KEY.");
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new ApiError(res.status, err.error?.message || `Model ${model} unavailable (${res.status}).`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!rawText) throw new ApiError(502, `Model ${model} returned an empty response.`);

  const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new ApiError(502, `Model ${model} returned malformed JSON.`);
  }
}

async function chatGeminiJSON(system: string, user: string, temperature: number): Promise<unknown> {
  const key = rawGeminiKey();
  const preferredModel = process.env.GEMINI_MODEL?.trim();
  const pool = Array.from(
    new Set([
      ...(preferredModel && !/gemini-2\.5-flash$|gemini-1\.5/.test(preferredModel) ? [preferredModel] : []),
      ...GEMINI_FAST_MODELS,
    ]),
  ).slice(0, 3);

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 25000);

  try {
    const result = await Promise.any(
      pool.map(async (model) => {
        const parsed = await callGeminiOnce(model, key, system, user, temperature, ac.signal);
        ac.abort(); // Cancel remaining slower requests once the fastest valid JSON returns
        return parsed;
      }),
    );
    return result;
  } catch (agg) {
    const errors = (agg as AggregateError)?.errors ?? [];
    const authErr = errors.find((e): e is ApiError => e instanceof ApiError && e.status === 401);
    if (authErr) throw authErr;
    const firstMsg = errors.find((e) => e instanceof Error && e.name !== "AbortError")?.message;
    throw new ApiError(503, firstMsg || "AI models timed out or are busy. Please try again.");
  } finally {
    clearTimeout(timer);
  }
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