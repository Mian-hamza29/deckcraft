import type { DeckConfig, Outline, Slide } from "../types";

async function post<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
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
    throw new Error("Network error. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  const errMsg = (data as { error?: unknown })?.error;
  if (!res.ok || (typeof errMsg === "string" && errMsg.length > 0)) {
    throw new Error(typeof errMsg === "string" ? errMsg : `Request failed (${res.status}).`);
  }
  return data as T;
}

export interface Status {
  textReady: boolean;
  imageReady: boolean;
  textModel: string;
  imageModel: string;
}

export async function getStatus(): Promise<Status> {
  const res = await fetch("/api/status", { cache: "no-store" });
  return res.json();
}

export const apiOutline = (config: Omit<DeckConfig, "themeId" | "aspect"> & Partial<DeckConfig>, signal?: AbortSignal) =>
  post<{ outline: Outline }>("/api/generate/outline", config, signal).then((r) => r.outline);

export const apiSlides = (config: DeckConfig, outline: Outline, signal?: AbortSignal) =>
  post<{ slides: Slide[] }>("/api/generate/slides", { config, outline }, signal).then((r) => r.slides);

export const apiSingleSlide = (
  config: DeckConfig,
  outline: Outline,
  single: { index: number; prev?: string; next?: string; instruction?: string },
) => post<{ slides: Slide[] }>("/api/generate/slides", { config, outline, single }).then((r) => r.slides[0]);

export const apiImage = (p: { prompt: string; themeStyle: string; aspect: string; nonce?: string }) =>
  post<{ id: string; url: string; cached: boolean }>("/api/generate/image", p);

export async function apiUpload(file: File): Promise<{ url: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Upload failed.");
  return data;
}
