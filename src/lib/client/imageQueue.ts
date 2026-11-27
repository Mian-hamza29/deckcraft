"use client";
import { apiImage } from "./api";
import { getDeck, mutateDeck } from "./deckStore";
import { THEMES } from "../themes";
import type { Deck, SlideImage } from "../types";

/**
 * Background image-generation queue. Lives at module level so it keeps running
 * while the user navigates between generator and editor. Concurrency is capped
 * to respect provider rate limits.
 */

const CONCURRENCY = 3;
interface Job {
  deckId: string;
  slideId: string;
  imageId: string;
  nonce?: string;
}
const queue: Job[] = [];
const inFlight = new Set<string>();
let active = 0;

const key = (j: Job) => `${j.deckId}:${j.slideId}:${j.imageId}`;

function patchImage(deckId: string, slideId: string, imageId: string, patch: Partial<SlideImage>) {
  mutateDeck(deckId, (d) => ({
    ...d,
    slides: d.slides.map((s) =>
      s.id !== slideId ? s : { ...s, images: s.images.map((im) => (im.id === imageId ? { ...im, ...patch } : im)) },
    ),
  }));
}

function findImage(deck: Deck | undefined, slideId: string, imageId: string) {
  return deck?.slides.find((s) => s.id === slideId)?.images.find((i) => i.id === imageId);
}

async function run(job: Job) {
  const deck = getDeck(job.deckId);
  const img = findImage(deck, job.slideId, job.imageId);
  if (!deck || !img) return;
  patchImage(job.deckId, job.slideId, job.imageId, { status: "loading", error: undefined });
  try {
    const res = await apiImage({
      prompt: img.prompt,
      themeStyle: THEMES[deck.config.themeId].imageStyle,
      aspect: deck.config.aspect,
      nonce: job.nonce,
    });
    patchImage(job.deckId, job.slideId, job.imageId, { status: "ready", url: res.url, source: "ai", error: undefined });
  } catch (e) {
    patchImage(job.deckId, job.slideId, job.imageId, { status: "error", error: (e as Error).message });
  }
}

function pump() {
  while (active < CONCURRENCY && queue.length) {
    const job = queue.shift()!;
    active++;
    run(job).finally(() => {
      active--;
      inFlight.delete(key(job));
      pump();
    });
  }
}

export function enqueueImage(job: Job) {
  const k = key(job);
  if (inFlight.has(k)) return;
  inFlight.add(k);
  patchImage(job.deckId, job.slideId, job.imageId, { status: "loading", error: undefined });
  queue.push(job);
  pump();
}

/** Queue every image in a deck that has no result yet (also recovers after a page reload). */
export function enqueueMissing(deckId: string) {
  const deck = getDeck(deckId);
  if (!deck) return;
  for (const s of deck.slides) {
    for (const im of s.images) {
      if (im.url || im.status === "error") continue;
      if (inFlight.has(`${deckId}:${s.id}:${im.id}`)) continue;
      enqueueImage({ deckId, slideId: s.id, imageId: im.id });
    }
  }
}

export function regenerateImage(deckId: string, slideId: string, imageId: string) {
  enqueueImage({ deckId, slideId, imageId, nonce: Math.random().toString(36).slice(2, 8) });
}

export function retryFailed(deckId: string) {
  const deck = getDeck(deckId);
  if (!deck) return;
  for (const s of deck.slides)
    for (const im of s.images) if (im.status === "error") enqueueImage({ deckId, slideId: s.id, imageId: im.id });
}

export function imageStats(deck: Deck | undefined) {
  let total = 0,
    ready = 0,
    failed = 0;
  for (const s of deck?.slides ?? [])
    for (const im of s.images) {
      total++;
      if (im.url && im.status === "ready") ready++;
      else if (im.status === "error") failed++;
    }
  return { total, ready, failed, pending: total - ready - failed };
}
