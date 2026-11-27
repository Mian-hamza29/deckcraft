import type { LayoutType, Slide, SlideImage } from "./types";

export const uid = (p = "id") =>
  `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

/** How many AI images each layout displays. Layouts with 0 are visual in their own right (diagram, chart, cards). */
export const IMAGE_SLOTS: Record<LayoutType, number> = {
  cover: 1,
  "title-subtitle": 0,
  "image-text": 1,
  "text-image": 1,
  "full-bleed": 1,
  "two-column": 1,
  "three-card": 0,
  statistics: 1,
  infographic: 0,
  timeline: 0,
  process: 0,
  comparison: 0,
  quote: 1,
  chart: 0,
  gallery: 3,
  section: 1,
  conclusion: 1,
};

/** Does the slide hold enough content for this layout? */
export function layoutIsSatisfied(s: Slide, layout: LayoutType): boolean {
  switch (layout) {
    case "three-card":
    case "infographic":
      return (s.cards?.length ?? 0) >= 3;
    case "statistics":
      return (s.stats?.length ?? 0) >= 2;
    case "timeline":
    case "process":
      return (s.steps?.length ?? 0) >= 3;
    case "comparison":
      return !!s.comparison?.left?.points?.length && !!s.comparison?.right?.points?.length;
    case "quote":
      return !!s.quote?.text;
    case "chart":
      return !!s.chart && s.chart.values.length >= 2 && s.chart.labels.length === s.chart.values.length;
    case "two-column":
      return (s.bullets?.length ?? 0) >= 2 || (s.cards?.length ?? 0) >= 2;
    default:
      return true;
  }
}

/** Best alternative layout when the requested one lacks the content it needs. */
function fallbackLayout(s: Slide, preferred: LayoutType, index: number): LayoutType {
  if (s.stats && s.stats.length >= 2) return "statistics";
  if (s.steps && s.steps.length >= 3) return "process";
  if (s.comparison?.left?.points?.length) return "comparison";
  if (s.chart && s.chart.values.length >= 2) return "chart";
  if (s.cards && s.cards.length >= 3) return "three-card";
  if (s.quote?.text) return "quote";
  if (s.bullets && s.bullets.length >= 2) return index % 2 === 0 ? "image-text" : "text-image";
  return preferred === "title-subtitle" ? "title-subtitle" : index % 2 === 0 ? "image-text" : "text-image";
}

const SIMILAR: Partial<Record<LayoutType, LayoutType[]>> = {
  "image-text": ["text-image", "two-column", "full-bleed"],
  "text-image": ["image-text", "two-column", "full-bleed"],
  "two-column": ["image-text", "text-image"],
  "three-card": ["infographic"],
  infographic: ["three-card"],
  timeline: ["process"],
  process: ["timeline"],
  "full-bleed": ["image-text", "text-image"],
};

/**
 * Smart layout pass: validates content/layout fit, pins cover and conclusion,
 * and avoids the same layout twice in a row.
 */
export function applyLayoutEngine(slides: Slide[]): Slide[] {
  const out = slides.map((s) => ({ ...s }));
  const n = out.length;
  out.forEach((s, i) => {
    if (i === 0) {
      s.layout = "cover";
    } else if (i === n - 1 && n > 2) {
      s.layout = "conclusion";
    } else {
      if (s.layout === "cover" || s.layout === "conclusion") s.layout = "image-text";
      if (!layoutIsSatisfied(s, s.layout)) s.layout = fallbackLayout(s, s.layout, i);
    }
  });
  for (let i = 1; i < n - 1; i++) {
    const prev = out[i - 1].layout;
    if (out[i].layout === prev) {
      const alts = SIMILAR[out[i].layout] ?? [];
      const choice = alts.find((l) => l !== prev && layoutIsSatisfied(out[i], l));
      if (choice) out[i].layout = choice;
    }
  }
  return out.map(ensureImages);
}

/** Make the slide's image list match its layout's slots, keeping existing images. */
export function ensureImages(s: Slide): Slide {
  const want = IMAGE_SLOTS[s.layout];
  const images: SlideImage[] = (s.images ?? []).slice(0, Math.max(want, 0));
  while (images.length < want) {
    const n = images.length;
    images.push({
      id: uid("img"),
      prompt: s.images?.[0]?.prompt
        ? n === 0
          ? s.images[0].prompt
          : `${s.images[0].prompt} — alternate view ${n + 1}`
        : s.title,
      status: "idle",
      focalX: 50,
      focalY: 50,
      overlay: undefined,
    });
  }
  return { ...s, images };
}

/** Change a slide's layout, adapting its content so nothing is lost or blank. */
export function changeLayout(s: Slide, layout: LayoutType): Slide {
  const next: Slide = { ...s, layout };
  if (!layoutIsSatisfied(next, layout)) {
    const bullets = next.bullets?.length
      ? next.bullets
      : next.body
      ? [next.body]
      : [];
    switch (layout) {
      case "three-card":
      case "infographic":
        next.cards = (next.cards?.length ?? 0) >= 3 ? next.cards : bulletsToCards(bullets, 3);
        break;
      case "timeline":
      case "process":
        next.steps =
          (next.steps?.length ?? 0) >= 3
            ? next.steps
            : bulletsToCards(bullets, 3).map((c, i) => ({ title: c.title || `Step ${i + 1}`, text: c.text }));
        break;
      case "statistics":
        next.stats = [
          { value: "—", label: "Add a figure" },
          { value: "—", label: "Add a figure" },
        ];
        break;
      case "quote":
        next.quote = { text: next.body || next.title, author: "" };
        break;
      case "comparison":
        next.comparison = {
          left: { title: "Option A", points: bullets.slice(0, 3).length ? bullets.slice(0, 3) : ["Add point"] },
          right: { title: "Option B", points: ["Add point"] },
        };
        break;
      case "chart":
        next.chart = {
          type: "bar",
          labels: ["A", "B", "C"],
          values: [1, 2, 3],
          caption: "Edit this chart data",
        };
        break;
      case "two-column":
        next.bullets = bullets.length >= 2 ? bullets : [...bullets, "Add point"];
        break;
    }
  }
  return ensureImages(next);
}

function bulletsToCards(bullets: string[], min: number) {
  const cards = bullets.map((b) => {
    const [head, ...rest] = b.split(/[:—–-]\s+/);
    return rest.length
      ? { title: head.slice(0, 40), text: rest.join(" ") }
      : { title: "", text: b };
  });
  while (cards.length < min) cards.push({ title: "New point", text: "Add details here." });
  return cards.map((c, i) => ({ title: c.title || `Point ${i + 1}`, text: c.text }));
}

export function blankSlide(layout: LayoutType = "image-text"): Slide {
  return ensureImages({
    id: uid("s"),
    layout,
    title: "New slide",
    bullets: ["First key point", "Second key point", "Third key point"],
    images: [],
  });
}
