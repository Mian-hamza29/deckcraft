import type { SlideDraft } from "./schemas";

const GENERIC_TITLE =
  /^(slide\s*\d+|overview|introduction|intro|conclusion|summary|key (points|benefits|takeaways)|agenda|background|details|thank you|questions\??|content|main (points|ideas?)|about|topic)$/i;
const FILLER =
  /(plays? a (crucial|vital|key|significant) role|in today'?s (fast-paced |digital |modern )?world|revolutioni[sz]\w*|cutting[- ]edge|game[- ]chang\w*|key benefits|important aspects|unlock(s|ing)? the (power|potential)|leverag(e|es|ing)\b|lorem ipsum|point \d\b|add (point|details|a figure)|data synthesized)/i;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

const BULLET_LAYOUTS = new Set(["image-text", "text-image", "two-column", "conclusion"]);

export const UNSOURCED_NOTE = "";

/** Returns human-readable problems; empty array means the draft meets executive standards. */
export function checkSlides(slides: SlideDraft[]): string[] {
  const issues: string[] = [];
  const titles = new Set<string>();
  slides.forEach((s, i) => {
    const n = `Slide ${i + 1} ("${s.title.slice(0, 40)}")`;
    const isEnd = i === 0 || i === slides.length - 1;
    if (GENERIC_TITLE.test(s.title.trim()) && !(isEnd && words(s.title) > 1))
      issues.push(`${n}: title is vague — state a clear takeaway.`);
    if (titles.has(s.title.trim().toLowerCase())) issues.push(`${n}: duplicate title.`);
    titles.add(s.title.trim().toLowerCase());

    const textBlobs = [
      s.subtitle ?? "",
      s.body ?? "",
      s.takeaway ?? "",
      s.sourceNote ?? "",
      ...(s.bullets ?? []),
      ...(s.cards ?? []).map((c) => `${c.title} ${c.text}`),
      ...(s.steps ?? []).map((c) => `${c.title} ${c.text}`),
    ];
    const filler = textBlobs.find((t) => FILLER.test(t));
    if (filler) issues.push(`${n}: contains filler wording ("${filler.slice(0, 60)}").`);

    if (BULLET_LAYOUTS.has(s.layout)) {
      const b = s.bullets ?? [];
      const min = s.layout === "two-column" ? 4 : 3;
      if (b.length < min || b.length > 4) issues.push(`${n}: use 3-4 concise bullets (has ${b.length}).`);
      const verbose = b.filter((x) => words(x) > 16);
      if (verbose.length > 0) issues.push(`${n}: shorten verbose bullets to under 15 words each.`);
      if (!s.takeaway && s.layout !== "conclusion") issues.push(`${n}: missing single-line takeaway.`);
    }
    if (s.layout === "three-card" || s.layout === "infographic") {
      if ((s.cards?.length ?? 0) < 3) issues.push(`${n}: needs at least 3 cards.`);
      if ((s.cards ?? []).some((c) => words(c.text) < 4)) issues.push(`${n}: card explanation is too sparse.`);
    }
    if (s.layout === "timeline" || s.layout === "process") {
      if ((s.steps?.length ?? 0) < 3) issues.push(`${n}: needs at least 3 steps.`);
      if ((s.steps ?? []).some((c) => words(c.text) < 4)) issues.push(`${n}: step explanation is too sparse.`);
    }
    if (s.layout === "statistics") {
      const st = s.stats ?? [];
      if (st.length < 2 || st.some((x) => !/\d/.test(x.value) || words(x.label) < 2))
        issues.push(`${n}: stats need >=2 real numeric values with exact metric labels, or convert to comparison/three-card.`);
      if (!s.sourceNote?.trim()) issues.push(`${n}: statistics slide missing sourceNote — convert to qualitative layout if unsourced.`);
    }
    if (s.layout === "chart") {
      const ch = s.chart;
      if (!ch || ch.labels.length < 2 || ch.values.length < 2 || ch.values.every((v) => v === 0)) {
        issues.push(`${n}: chart has empty or missing data — convert to comparison or three-card.`);
      }
      if (!s.sourceNote?.trim()) issues.push(`${n}: chart slide missing sourceNote — convert to comparison/three-card if unsourced.`);
    }
    if (s.layout === "comparison") {
      const c = s.comparison;
      if (!c || c.left.points.length < 3 || c.right.points.length < 3)
        issues.push(`${n}: comparison needs 3-4 concise points on each side.`);
    }
    if (i > 0 && words(s.notes ?? "") < 15) issues.push(`${n}: speaker notes need 3-4 sentences of context.`);
  });
  return issues;
}

/** Remove fabricated "Data synthesized" captions; never invent fake source attributions. */
export function labelUnsourced(slides: SlideDraft[]): SlideDraft[] {
  return slides.map((s) => {
    const note = s.sourceNote?.trim() || "";
    if (/data synthesized|model-estimated|unverified estimate/i.test(note)) {
      return { ...s, sourceNote: undefined };
    }
    return s;
  });
}

/**
 * Anchors an image prompt to the user's topic so the visual search stays
 * anchored to the subject. Idempotent.
 */
export function anchorPrompt(topic: string, prompt: string): string {
  const p = prompt.trim();
  if (!topic.trim() || p.toLowerCase().includes(topic.trim().toLowerCase())) return p;
  return `Subject area: ${topic.trim()}. Scene: ${p}`;
}
