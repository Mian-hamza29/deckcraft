"use client";
import { useSyncExternalStore } from "react";
import type { Deck } from "../types";

/**
 * Client-side deck store. Decks persist in localStorage (images live on the
 * server and are referenced by URL, so decks stay small). The module-level
 * state survives client-side navigation, so background image generation keeps
 * running when the user moves from the generator to the editor.
 */

const INDEX_KEY = "deckcraft:index";
const deckKey = (id: string) => `deckcraft:deck:${id}`;

let cache = new Map<string, Deck>();
let version = 0;
const listeners = new Set<() => void>();
const saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
let saveStatus: "saved" | "saving" | "failed" = "saved";

function emit() {
  version++;
  listeners.forEach((l) => l());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function readIndex(): string[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) || "[]");
  } catch {
    return [];
  }
}

function persist(id: string) {
  const deck = cache.get(id);
  if (!deck) return;
  try {
    localStorage.setItem(deckKey(id), JSON.stringify(deck));
    const idx = readIndex();
    if (!idx.includes(id)) localStorage.setItem(INDEX_KEY, JSON.stringify([id, ...idx]));
    saveStatus = "saved";
  } catch {
    saveStatus = "failed";
  }
  emit();
}

function schedulePersist(id: string) {
  saveStatus = "saving";
  const t = saveTimers.get(id);
  if (t) clearTimeout(t);
  saveTimers.set(
    id,
    setTimeout(() => {
      saveTimers.delete(id);
      persist(id);
    }, 400),
  );
}

export function getSaveStatus() {
  return saveStatus;
}

export function getDeck(id: string): Deck | undefined {
  if (cache.has(id)) return cache.get(id);
  if (typeof localStorage === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(deckKey(id));
    if (!raw) return undefined;
    const deck = JSON.parse(raw) as Deck;
    cache.set(id, deck);
    return deck;
  } catch {
    return undefined;
  }
}

export function listDecks(): Deck[] {
  if (typeof localStorage === "undefined") return [];
  return readIndex()
    .map((id) => getDeck(id))
    .filter((d): d is Deck => !!d)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function putDeck(deck: Deck) {
  cache.set(deck.id, deck);
  persist(deck.id);
}

export function mutateDeck(id: string, fn: (d: Deck) => Deck) {
  const cur = getDeck(id);
  if (!cur) return;
  const next = fn(cur);
  cache.set(id, { ...next, updatedAt: Date.now() });
  emit();
  schedulePersist(id);
}

export function removeDeck(id: string) {
  cache.delete(id);
  try {
    localStorage.removeItem(deckKey(id));
    localStorage.setItem(INDEX_KEY, JSON.stringify(readIndex().filter((x) => x !== id)));
  } catch {
    /* ignore */
  }
  emit();
}

export function flushSaves() {
  for (const id of Array.from(saveTimers.keys())) {
    clearTimeout(saveTimers.get(id)!);
    saveTimers.delete(id);
    persist(id);
  }
}

/** React hook: the current deck (re-renders on any change). */
export function useDeck(id: string | null): Deck | undefined {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return id ? getDeck(id) : undefined;
}

export function useSaveStatus() {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return saveStatus;
}

export function useDeckList(): Deck[] {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return listDecks();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", flushSaves);
}
