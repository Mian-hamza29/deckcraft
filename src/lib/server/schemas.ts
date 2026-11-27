import { z } from "zod";
import { ALL_LAYOUTS, type LayoutType, type Outline, type Slide } from "../types";
import { uid } from "../layouts";

const layoutEnum = z
  .string()
  .transform((v) => (ALL_LAYOUTS.includes(v as LayoutType) ? (v as LayoutType) : "image-text"));

export const OutlineSchema = z.object({
  analysis: z.object({
    title: z.string().default(""),
    audienceSummary: z.string().default(""),
    purposeSummary: z.string().default(""),
    storyStructure: z.string().default(""),
    subtopics: z.array(z.string()).default([]),
    imageStyleHint: z.string().default(""),
  }),
  items: z
    .array(
      z.object({
        title: z.string().min(1),
        chapter: z.string().default(""),
        purpose: z.string().default(""),
        keyPoints: z.array(z.string()).catch([]),
        outcome: z.string().default(""),
        layout: layoutEnum,
        imageIdea: z.string().default(""),
      }),
    )
    .min(2),
});

const str = z.string().catch("");
const strArr = z.array(z.string()).catch([]);

export const SlideDraftSchema = z.object({
  layout: layoutEnum,
  title: z.string().min(1),
  subtitle: str.optional(),
  body: str.optional(),
  bullets: strArr.optional(),
  cards: z.array(z.object({ title: str, text: str })).catch([]).optional(),
  stats: z.array(z.object({ value: z.coerce.string(), label: str })).catch([]).optional(),
  steps: z.array(z.object({ title: str, text: str })).catch([]).optional(),
  quote: z.object({ text: str, author: str.optional() }).optional().catch(undefined),
  comparison: z
    .object({
      left: z.object({ title: str, points: strArr }),
      right: z.object({ title: str, points: strArr }),
    })
    .optional()
    .catch(undefined),
  chart: z
    .object({
      type: z.enum(["bar", "line", "pie"]).catch("bar"),
      labels: strArr,
      values: z.array(z.coerce.number()).catch([]),
      unit: str.optional(),
      caption: str.optional(),
    })
    .optional()
    .catch(undefined),
  takeaway: str.optional(),
  sourceNote: str.optional(),
  imagePrompt: str.optional(),
  notes: str.optional(),
});

export const SlidesResponseSchema = z.object({ slides: z.array(SlideDraftSchema).min(1) });

export type SlideDraft = z.infer<typeof SlideDraftSchema>;

export function draftToSlide(d: SlideDraft, fallbackImageIdea: string): Slide {
  const prompt = d.imagePrompt?.trim() || fallbackImageIdea || d.title;
  return {
    id: uid("s"),
    layout: d.layout,
    title: d.title,
    subtitle: d.subtitle || undefined,
    body: d.body || undefined,
    bullets: d.bullets?.length ? d.bullets : undefined,
    cards: d.cards?.length ? d.cards : undefined,
    stats: d.stats?.length ? d.stats : undefined,
    steps: d.steps?.length ? d.steps : undefined,
    quote: d.quote?.text ? d.quote : undefined,
    comparison: d.comparison,
    chart: d.chart && d.chart.values.length ? d.chart : undefined,
    takeaway: d.takeaway || undefined,
    sourceNote: d.sourceNote || undefined,
    notes: d.notes || undefined,
    images: [
      {
        id: uid("img"),
        prompt,
        status: "idle",
        focalX: 50,
        focalY: 50,
      },
    ],
  };
}

export const ConfigSchema = z.object({
  topic: z.string().trim().min(2, "Enter a topic.").max(300),
  description: z.string().max(2000).optional(),
  audience: z.string().max(100).default("General audience"),
  purpose: z.string().max(100).default("Inform"),
  slideCount: z.number().int().min(3).max(20).default(10),
  language: z.string().max(40).default("English"),
  themeId: z.string().default("professional"),
  aspect: z.enum(["16:9", "4:3", "1:1"]).default("16:9"),
});

export type { Outline };
