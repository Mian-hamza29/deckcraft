/**
 * Topic-driven AI service. Replaces the old `AIService` in aiService.ts.
 *
 * Changes from the old file:
 * - No API key in the browser. All AI calls go to backend routes that hold OPENAI_API_KEY.
 * - No hardcoded "nature" / "general" fallback slides or Unsplash URL pools. If generation
 *   fails, a GenerationError is thrown and shown to the user; nothing is invented.
 * - Image prompts are anchored to the user's topic on the server (see server/quality.ts).
 * - Layouts come from the outline; the same layout is never used on two neighbouring slides.
 */

export type Aspect = "16:9" | "4:3" | "1:1";

export interface GenerationRequest {
  topic: string;
  description?: string;
  audience?: string;
  purpose?: string;
  slideCount: number;
  language?: string;
  themeId?: string;
  aspect?: Aspect;
}

export interface OutlineItem {
  id: string;
  title: string;
  chapter?: string;
  purpose: string;
  keyPoints?: string[];
  outcome?: string;
  layout: string;
  imageIdea: string;
}

export interface Outline {
  analysis: {
    title: string;
    audienceSummary: string;
    purposeSummary: string;
    storyStructure: string;
    subtopics: string[];
    imageStyleHint: string;
  };
  items: OutlineItem[];
}

export interface SlideImage {
  id: string;
  prompt: string;
  url?: string;
  status: "idle" | "loading" | "ready" | "error";
  error?: string;
}

export interface PresentationSlide {
  id: string;
  layout: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string;
  takeaway?: string;
  sourceNote?: string;
  notes?: string;
  cards?: { title: string; text: string }[];
  stats?: { value: string; label: string }[];
  steps?: { title: string; text: string }[];
  quote?: { text: string; author?: string };
  comparison?: {
    left: { title: string; points: string[] };
    right: { title: string; points: string[] };
  };
  chart?: { type: "bar" | "line" | "pie"; labels: string[]; values: number[]; unit?: string; caption?: string };
  images: SlideImage[];
}

export class GenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GenerationError";
  }
}

async function postJSON<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new GenerationError("Network error. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new GenerationError(data.error || `Request failed (${res.status}).`);
  return data as T;
}

/** Validates and normalises the request before it is sent. */
function cleanRequest(req: GenerationRequest) {
  const topic = (req.topic ?? "").trim();
  if (topic.length < 2) throw new GenerationError("Enter a topic to get started.");
  return {
    topic,
    description: req.description?.trim() || undefined,
    audience: req.audience || "General audience",
    purpose: req.purpose || "Inform",
    slideCount: Math.min(20, Math.max(5, Math.round(req.slideCount))),
    language: req.language || "English",
    themeId: req.themeId || "professional",
    aspect: req.aspect || "16:9",
  };
}

/**
 * Keeps the deck visually varied: first slide is the cover, last is the conclusion,
 * and no two neighbouring slides share a layout.
 */
export function enforceLayoutVariety<T extends { layout: string }>(items: T[]): T[] {
  const out = items.map((i) => ({ ...i }));
  out.forEach((it, i) => {
    if (i === 0) it.layout = "cover";
    else if (i === out.length - 1 && out.length > 2) it.layout = "conclusion";
    else if (it.layout === "cover" || it.layout === "conclusion") it.layout = "image-text";
  });
  const alternates = ["image-text", "text-image"];
  for (let i = 1; i < out.length - 1; i++) {
    if (out[i].layout === out[i - 1].layout) {
      out[i].layout = alternates.find((l) => l !== out[i - 1].layout && l !== out[i + 1]?.layout) ?? out[i].layout;
    }
  }
  return out;
}

export const AIService = {
  /** Step 1: topic analysis and chaptered outline. */
  async generateOutline(req: GenerationRequest, signal?: AbortSignal): Promise<Outline> {
    const config = cleanRequest(req);
    const res = await postJSON<{ outline: Outline }>("/api/generate/outline", config, signal);
    const items = res.outline?.items ?? [];
    if (items.length < 3) throw new GenerationError("The AI returned too few slides. Please try again.");
    return {
      ...res.outline,
      items: items.map((it, i) => ({ ...it, id: it.id || `item-${i + 1}` })),
    };
  },

  /** Step 2: detailed, topic-specific content for every outline item. */
  async generateSlidesFromOutline(
    req: GenerationRequest,
    outline: Outline,
    signal?: AbortSignal,
  ): Promise<PresentationSlide[]> {
    const config = cleanRequest(req);
    const res = await postJSON<{ slides: PresentationSlide[] }>(
      "/api/generate/slides",
      { config, outline },
      signal,
    );
    if (!res.slides?.length) throw new GenerationError("The AI returned no slide content. Please try again.");
    return enforceLayoutVariety(res.slides);
  },

  /** Step 3: one topic-anchored image for a slide. Throws on failure; never substitutes a stock photo. */
  async generateSlideImage(req: GenerationRequest, slide: PresentationSlide, signal?: AbortSignal): Promise<string> {
    const prompt = slide.images?.[0]?.prompt?.trim() || slide.title;
    const res = await postJSON<{ url: string }>(
      "/api/generate/image",
      { prompt, themeStyle: "", aspect: req.aspect || "16:9" },
      signal,
    );
    if (!res.url) throw new GenerationError("The image provider returned no image.");
    return res.url;
  },
};
