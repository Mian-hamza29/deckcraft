import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { ApiError, IMAGE_MODEL, openai, useUnsplash } from "./openai";
import type { AspectRatio } from "../types";

/**
 * Image service. Supports OpenAI image generation and topic-aware Unsplash search.
 * Storage uses local disk in development and /tmp on Vercel serverless.
 */

// On Vercel (serverless) the filesystem is read-only except /tmp.
const DIR = process.env.VERCEL
  ? path.join("/tmp", "deckcraft-images")
  : path.join(process.cwd(), ".data", "images");

function sizeFor(aspect: AspectRatio, model: string): string {
  const dalle3 = model.startsWith("dall-e-3");
  if (aspect === "1:1") return "1024x1024";
  return dalle3 ? "1792x1024" : "1536x1024";
}

function sanitize(p: string): string {
  return p.replace(/\s+/g, " ").trim().slice(0, 700);
}

export function buildPrompt(slidePrompt: string, themeStyle: string): string {
  return [
    sanitize(slidePrompt),
    `Visual style: ${sanitize(themeStyle)}.`,
    "Composition: a single clear subject with calm negative space so overlaid slide text stays readable.",
    "Strictly no text, letters, numbers, captions, logos, watermarks or user-interface elements anywhere in the image.",
  ].join(" ");
}

export function imageKey(prompt: string, style: string, aspect: AspectRatio, nonce = ""): string {
  return createHash("sha1").update(`v2|${IMAGE_MODEL}|${aspect}|${style}|${prompt}|${nonce}`).digest("hex").slice(0, 24);
}

async function ensureDir() {
  await fs.mkdir(DIR, { recursive: true });
}

export async function readStored(id: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{8,64}$/.test(id)) return null;
  try {
    return await fs.readFile(path.join(DIR, `${id}.img`));
  } catch {
    return null;
  }
}

export async function writeStored(id: string, data: Buffer) {
  await ensureDir();
  await fs.writeFile(path.join(DIR, `${id}.img`), data);
}

export function sniffMime(buf: Buffer): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf.slice(0, 4).toString() === "RIFF") return "image/webp";
  return "application/octet-stream";
}

export interface GeneratedImage {
  id: string;
  url: string;
  cached: boolean;
}

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "of", "in", "on", "at", "to", "for", "with", "by", "from",
  "into", "over", "under", "through", "across", "around", "about", "as", "is", "are", "was", "were",
  "be", "been", "this", "that", "these", "those", "its", "their", "subject", "area", "scene",
  "visual", "style", "background", "image", "photo", "photograph", "picture", "illustration",
  "showing", "depicting", "featuring", "capturing", "highlighting", "representing", "mood",
  "lighting", "light", "warm", "soft", "natural", "dramatic", "cinematic", "modern", "clean",
  "minimal", "editorial", "professional", "high", "quality", "resolution", "detailed", "shot",
  "close", "closeup", "wide", "angle", "view", "perspective", "composition", "negative", "space",
  "no", "text", "letters", "logos", "watermarks", "slide", "presentation",
]);

function extractKeywords(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function buildSearchQueries(prompt: string): string[] {
  let topicPart = "";
  let scenePart = prompt;

  const anchored = prompt.match(/Subject area:\s*(.+?)\.\s*Scene:\s*([\s\S]+)/i);
  if (anchored) {
    topicPart = anchored[1].trim();
    scenePart = anchored[2].trim();
  }

  const topicWords = Array.from(new Set(extractKeywords(topicPart)));
  const sceneWords = Array.from(new Set(extractKeywords(scenePart))).filter((w) => !topicWords.includes(w));

  const candidates = [
    [...topicWords.slice(0, 2), ...sceneWords.slice(0, 3)].join(" "),
    [...sceneWords.slice(0, 3), ...topicWords.slice(0, 1)].join(" "),
    sceneWords.slice(0, 3).join(" "),
    topicWords.slice(0, 2).join(" "),
  ]
    .map((q) => q.trim())
    .filter((q) => q.split(/\s+/).length >= 2 || topicWords.length <= 1);

  return Array.from(new Set(candidates.length ? candidates : [extractKeywords(prompt).slice(0, 3).join(" ")].filter(Boolean)));
}

async function searchWikimediaImage(query: string, seedHash: number): Promise<string | null> {
  try {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", `${query} filetype:bitmap`);
    url.searchParams.set("gsrnamespace", "6");
    url.searchParams.set("gsrlimit", "8");
    url.searchParams.set("prop", "imageinfo");
    url.searchParams.set("iiprop", "url|mime|size");
    url.searchParams.set("iiurlwidth", "1280");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "DeckCraftAI/1.0" },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { imageinfo?: Array<{ url?: string; thumburl?: string; mime?: string; width?: number; height?: number }> }
        >;
      };
    };

    const pages = Object.values(data.query?.pages || {});
    const valid = pages
      .map((p) => p.imageinfo?.[0])
      .filter(
        (info): info is { url?: string; thumburl?: string; mime?: string; width?: number; height?: number } =>
          !!info &&
          (info.mime === "image/jpeg" || info.mime === "image/png" || info.mime === "image/webp") &&
          (info.width ?? 0) >= 600 &&
          !!(info.thumburl || info.url),
      );

    if (valid.length === 0) return null;
    const picked = valid[seedHash % Math.min(4, valid.length)];
    return picked.thumburl || picked.url || null;
  } catch {
    return null;
  }
}

async function fetchTopicImageUrl(prompt: string, aspect: AspectRatio, nonce?: string): Promise<string> {
  const key = process.env.UNSPLASH_ACCESS_KEY?.trim();
  const orientation = aspect === "1:1" ? "squarish" : "landscape";
  const queries = buildSearchQueries(prompt);
  const seedHash = createHash("sha1").update(`${prompt}|${nonce || ""}`).digest()[0];

  if (key) {
    for (const q of queries) {
      try {
        const searchUrl = new URL("https://api.unsplash.com/search/photos");
        searchUrl.searchParams.set("query", q);
        searchUrl.searchParams.set("orientation", orientation);
        searchUrl.searchParams.set("per_page", "10");
        searchUrl.searchParams.set("content_filter", "high");

        const res = await fetch(searchUrl.toString(), {
          headers: { Authorization: `Client-ID ${key}` },
        });

        if (!res.ok) {
          // Stop hitting Unsplash if rate-limited or unauthorized
          if (res.status === 401 || res.status === 403 || res.status === 429) break;
          continue;
        }

        const data = (await res.json()) as {
          results?: Array<{
            alt_description?: string | null;
            description?: string | null;
            urls?: { regular?: string; small?: string };
          }>;
        };
        const results = data.results || [];
        if (results.length === 0) continue;

        const targetWords = new Set(extractKeywords(prompt));
        const scored = results
          .map((r, pos) => {
            const descWords = extractKeywords(`${r.alt_description || ""} ${r.description || ""}`);
            const overlap = descWords.filter((w) => targetWords.has(w)).length;
            return { r, overlap, pos };
          })
          .sort((a, b) => b.overlap - a.overlap || a.pos - b.pos);

        const topScore = scored[0].overlap;
        const bestPool = scored.filter((x) => x.overlap >= Math.max(0, topScore - 1)).slice(0, nonce ? 6 : 3);
        const picked = bestPool[seedHash % bestPool.length]?.r ?? results[0];
        const imgUrl = picked?.urls?.regular || picked?.urls?.small;
        if (imgUrl) return imgUrl;
      } catch {
        continue;
      }
    }
  }

  // Fallback to topic-matched Wikimedia Commons search
  for (const q of queries.slice(0, 3)) {
    const wikiUrl = await searchWikimediaImage(q, seedHash);
    if (wikiUrl) return wikiUrl;
  }

  throw new ApiError(502, "No topic-related image was found for this slide.");
}

export async function generateImage(opts: {
  prompt: string;
  themeStyle: string;
  aspect: AspectRatio;
  nonce?: string;
}): Promise<GeneratedImage> {
  const { prompt, themeStyle, aspect, nonce } = opts;
  if (!prompt || prompt.trim().length < 3) throw new ApiError(400, "Image prompt is empty.");
  const id = imageKey(prompt, themeStyle, aspect, nonce);

  if (useUnsplash()) {
    const imageUrl = await fetchTopicImageUrl(prompt, aspect, nonce);
    return { id, url: imageUrl, cached: false };
  }

  const existing = await readStored(id);
  if (existing) return { id, url: `/api/images/${id}`, cached: true };

  const full = buildPrompt(prompt, themeStyle);
  const size = sizeFor(aspect, IMAGE_MODEL);
  const isGptImage = IMAGE_MODEL.startsWith("gpt-image");

  const res = await openai().images.generate({
    model: IMAGE_MODEL,
    prompt: full,
    n: 1,
    size: size as "1024x1024",
    ...(isGptImage
      ? ({ quality: "medium", output_format: "jpeg", output_compression: 82 } as Record<string, unknown>)
      : ({ response_format: "b64_json" } as Record<string, unknown>)),
  });

  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new ApiError(502, "The image provider returned no image.");
  await writeStored(id, Buffer.from(b64, "base64"));
  return { id, url: `/api/images/${id}`, cached: false };
}

export async function storeUpload(data: Buffer): Promise<GeneratedImage> {
  const mime = sniffMime(data);
  if (!mime.startsWith("image/")) throw new ApiError(400, "Unsupported image type.");
  if (data.length > 8 * 1024 * 1024) throw new ApiError(413, "Image is larger than 8 MB.");
  const id = createHash("sha1").update(data).digest("hex").slice(0, 24);
  await writeStored(id, data);
  return { id, url: `/api/images/${id}`, cached: false };
}
