import type { SlideDraft } from "./schemas";

const GENERIC_TITLE =
  /^(slide\s*\d+|overview|introduction|intro|conclusion|summary|key (points|benefits|takeaways)|agenda|background|details|thank you|questions\??|content|main (points|ideas?)|about|topic)$/i;
const FILLER =
  /(plays? a (crucial|vital|key|significant) role|in today'?s (fast-paced |digital |modern )?world|revolutioni[sz]\w*|cutting[- ]edge|game[- ]chang\w*|key benefits|important aspects|unlock(s|ing)? the (power|potential)|leverag(e|es|ing)\b|lorem ipsum|point \d\b|add (point|details|a figure))/i;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

const BULLET_LAYOUTS = new Set(["image-text", "text-image", "two-column", "conclusion"]);

export const UNSOURCED_NOTE = "Approximate, model-estimated figures — verify before presenting";

/** Returns human-readable problems; empty array means the draft is acceptable. */
export function checkSlides(slides: SlideDraft[]): string[] {
  const issues: string[] = [];
  const titles = new Set<string>();
  slides.forEach((s, i) => {
    const n = `Slide ${i + 1} ("${s.title.slice(0, 40)}")`;
    const isEnd = i === 0 || i === slides.length - 1;
    if (GENERIC_TITLE.test(s.title.trim()) && !(isEnd && words(s.title) > 1))
      issues.push(`${n}: title is generic — state the slide's actual point.`);
    if (titles.has(s.title.trim().toLowerCase())) issues.push(`${n}: duplicate title.`);
    titles.add(s.title.trim().toLowerCase());

    const textBlobs = [
      s.subtitle ?? "",
      s.body ?? "",
      s.takeaway ?? "",
      ...(s.bullets ?? []),
      ...(s.cards ?? []).map((c) => `${c.title} ${c.text}`),
      ...(s.steps ?? []).map((c) => `${c.title} ${c.text}`),
    ];
    const filler = textBlobs.find((t) => FILLER.test(t));
    if (filler) issues.push(`${n}: contains filler/placeholder wording ("${filler.slice(0, 60)}").`);

    if (BULLET_LAYOUTS.has(s.layout)) {
      const b = s.bullets ?? [];
      const min = s.layout === "two-column" ? 4 : 3;
      if (b.length < min) issues.push(`${n}: needs at least ${min} explained bullets (has ${b.length}).`);
      const thin = b.filter((x) => words(x) < 8);
      if (b.length && thin.length > Math.floor(b.length / 2))
        issues.push(`${n}: bullets are too thin — each needs a lead term plus a one-sentence explanation.`);
      if (!s.takeaway && s.layout !== "conclusion") issues.push(`${n}: missing takeaway.`);
    }
    if (s.layout === "three-card" || s.layout === "infographic") {
      if ((s.cards?.length ?? 0) < 3) issues.push(`${n}: needs at least 3 cards.`);
      if ((s.cards ?? []).some((c) => words(c.text) < 6)) issues.push(`${n}: card text is too short to explain anything.`);
    }
    if (s.layout === "timeline" || s.layout === "process") {
      if ((s.steps?.length ?? 0) < 3) issues.push(`${n}: needs at least 3 steps.`);
      if ((s.steps ?? []).some((c) => words(c.text) < 5)) issues.push(`${n}: step explanations are too short.`);
    }
    if (s.layout === "statistics") {
      const st = s.stats ?? [];
      if (st.some((x) => !/\d/.test(x.value) || words(x.label) < 3))
        issues.push(`${n}: stats need real numeric values with descriptive labels (what is measured, where).`);
    }
    if (s.layout === "comparison") {
      const c = s.comparison;
      if (!c || c.left.points.length < 3 || c.right.points.length < 3)
        issues.push(`${n}: comparison needs 3-4 specific points on each side.`);
    }
    if (i > 0 && words(s.notes ?? "") < 20) issues.push(`${n}: speaker notes should be 3-5 sentences of extra depth.`);
  });
  return issues;
}

/** Numbers without attribution must never look verified. */
export function labelUnsourced(slides: SlideDraft[]): SlideDraft[] {
  return slides.map((s) =>
    (s.layout === "statistics" || s.layout === "chart") && !s.sourceNote?.trim()
      ? { ...s, sourceNote: UNSOURCED_NOTE }
      : s,
  );
}

/**
 * Anchors an image prompt to the user's topic so the picture is about the
 * subject, not just the slide's wording. Idempotent.
 */
export function anchorPrompt(topic: string, prompt: string): string {
  const p = prompt.trim();
  if (!topic.trim() || p.toLowerCase().includes(topic.trim().toLowerCase())) return p;
  return `Subject area: ${topic.trim()}. Scene: ${p}`;
}
