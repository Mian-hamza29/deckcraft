"use client";
import { apiOutline, apiSlides } from "./api";
import { putDeck } from "./deckStore";
import { enqueueMissing } from "./imageQueue";
import type { Deck, DeckConfig } from "../types";

export interface Progress {
  current: number;
  done: boolean;
  deckId?: string;
  step?: string;
}

export async function generateDeck(
  config: DeckConfig,
  onProgress: (progress: Progress) => void,
  signal?: AbortSignal,
): Promise<string> {
  onProgress({
    current: 15,
    done: false,
    step: "Analyzing topic and structuring outline...",
  });

  const outline = await apiOutline(config, signal);

  onProgress({
    current: 45,
    done: false,
    step: "Writing slide content and speaker notes...",
  });

  const slides = await apiSlides(config, outline, signal);

  onProgress({
    current: 85,
    done: false,
    step: "Saving presentation and queuing visuals...",
  });

  const now = Date.now();
  const deckId = `deck_${now}`;
  const deck: Deck = {
    id: deckId,
    title: outline.analysis?.title?.trim() || config.topic,
    config,
    slides,
    createdAt: now,
    updatedAt: now,
  };

  putDeck(deck);
  enqueueMissing(deckId);

  onProgress({
    current: 100,
    done: true,
    deckId,
    step: "Presentation ready!",
  });

  return deckId;
}
