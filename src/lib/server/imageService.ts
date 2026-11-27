import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { ApiError, IMAGE_MODEL, openai, useUnsplash } from "./openai";
import type { AspectRatio } from "../types";

/**
- Image service. Images come from a real AI image-generation API (OpenAI).
- Storage is a simple local-disk store keyed by a hash of prompt+style+size, so
- an identical request is never generated (or billed) twice. To move to S3 or
- another provider, only `readStored` / `writeStored` / `generate` need to change.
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
  return createHash("sha1").update(`${IMAGE_MODEL}|${aspect}|${style}|${prompt}|${nonce}`).digest("hex").slice(0, 24);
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

const PUBLIC_FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80",
];

async function fetchUnsplashImage(prompt: string, aspect: AspectRatio, nonce?: string): Promise<Buffer> {
  const key = process.env.UNSPLASH_ACCESS_KEY?.trim();

  // Key na hone par direct high-resolution Unsplash CDN fallback images fetch karein
  if (!key) {
    const hashIdx = createHash("sha1").update(prompt + (nonce || "")).digest()[0];
    const chosenUrl = PUBLIC_FALLBACK_IMAGES[hashIdx % PUBLIC_FALLBACK_IMAGES.length];
    const fallbackRes = await fetch(chosenUrl);
    if (fallbackRes.ok) return Buffer.from(await fallbackRes.arrayBuffer());
    throw new ApiError(502, "Could not fetch public fallback image.");
  }

  const orientation = aspect === "1:1" ? "squarish" : "landscape";
  const cleanQuery = sanitize(prompt)
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const queries = [
    cleanQuery.split(" ").slice(0, 6).join(" "),
    cleanQuery.split(" ").slice(0, 3).join(" "),
    "abstract minimal background",
  ].filter(Boolean);

  for (const q of queries) {
    const searchUrl = new URL("https://api.unsplash.com/search/photos");
    searchUrl.searchParams.set("query", q);
    searchUrl.searchParams.set("orientation", orientation);
    searchUrl.searchParams.set("per_page", "10");

    const res = await fetch(searchUrl.toString(), {
      headers: { Authorization: `Client-ID ${key}` },
    });

    if (res.status === 401 || res.status === 403) {
      const fallbackRes = await fetch(PUBLIC_FALLBACK_IMAGES[0]);
      if (fallbackRes.ok) return Buffer.from(await fallbackRes.arrayBuffer());
      throw new ApiError(401, "Unsplash API key was rejected or rate-limited.");
    }
    if (!res.ok) continue;

    const data = (await res.json()) as {
      results?: Array<{ urls?: { regular?: string; small?: string } }>;
    };
    const results = data.results || [];
    if (results.length === 0) continue;

    let idx = 0;
    if (nonce) {
      const hash = createHash("sha1").update(nonce).digest()[0];
      idx = hash % results.length;
    }
    const imgUrl = results[idx]?.urls?.regular || results[idx]?.urls?.small;
    if (!imgUrl) continue;

    const imgRes = await fetch(imgUrl);
    if (!imgRes.ok) continue;
    return Buffer.from(await imgRes.arrayBuffer());