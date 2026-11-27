import { z } from "zod";
import { chatJSON, errorResponse, ApiError } from "@/lib/server/openai";
import { SLIDES_SYSTEM, slidesUser, singleSlideUser, retryNote } from "@/lib/server/prompts";
import { anchorPrompt, checkSlides, labelUnsourced } from "@/lib/server/quality";
import { ConfigSchema, SlidesResponseSchema, draftToSlide } from "@/lib/server/schemas";
import type { DeckConfig, Outline, Slide } from "@/lib/types";

export const maxDuration = 180;

const OutlineIn = z.object({
  analysis: z.any(),
  items: z
    .array(
      z.object({
        title: z.string(),
        chapter: z.string().optional(),
        purpose: z.string(),
        keyPoints: z.array(z.string()).optional(),
        outcome: z.string().optional(),
        layout: z.string(),
        imageIdea: z.string(),
      }),
    )
    .min(1),
});

const Body = z.object({
  config: ConfigSchema,
  outline: OutlineIn,
  /** When set, regenerate only this slide. */
  single: z
    .object({
      index: z.number().int().min(0),
      prev: z.string().optional(),
      next: z.string().optional(),
      instruction: z.string().max(500).optional(),
    })
    .optional(),
});

/** Every image prompt must mention the user's topic. */
function anchorSlide(slide: Slide, topic: string): Slide {
  return {
    ...slide,
    images: slide.images.map((im) => ({ ...im, prompt: anchorPrompt(topic, im.prompt) })),
  };
}

export async function POST(req: Request) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Invalid request.");
    const config = parsed.data.config as unknown as DeckConfig;
    const outline = parsed.data.outline as unknown as Outline;

    if (parsed.data.single) {
      const { index, prev, next, instruction } = parsed.data.single;
      const item = outline.items[index];
      if (!item) throw new ApiError(400, "Slide not found in outline.");
      const raw = await chatJSON(
        SLIDES_SYSTEM,
        singleSlideUser(config, item, index + 1, outline.items.length, { prev, next }, instruction),
        0.9,
      );
      const r = SlidesResponseSchema.safeParse(raw);
      if (!r.success) throw new ApiError(502, "The AI slide was not in the expected format.");
      const one = draftToSlide(r.data.slides[0], item.imageIdea);
      return Response.json({ slides: [anchorSlide(one, config.topic)] });
    }

    const userPrompt = slidesUser(config, outline);
    const attempt = async (extra = "") => {
      const raw = await chatJSON(SLIDES_SYSTEM, userPrompt + extra, 0.6);
      const r = SlidesResponseSchema.safeParse(raw);
      if (!r.success) throw new ApiError(502, "The AI slide content was not in the expected format. Please try again.");
      if (r.data.slides.length < outline.items.length)
        throw new ApiError(502, "The AI returned fewer slides than the outline. Please try again.");
      return r.data.slides.slice(0, outline.items.length);
    };
    // First draft; if it is generic or thin, retry once with specific feedback and keep the better one.
    let drafts = await attempt();
    let issues = checkSlides(drafts);
    let retried = false;
    if (issues.length > 0) {
      retried = true;
      try {
        const second = await attempt(retryNote(issues.slice(0, 12)));
        const secondIssues = checkSlides(second);
        if (secondIssues.length <= issues.length) {
          drafts = second;
          issues = secondIssues;
        }
      } catch {
        /* keep the first draft */
      }
    }
    drafts = labelUnsourced(drafts);
    const r = { data: { slides: drafts } };
    const slides = outline.items.map((it, i) =>
      anchorSlide(draftToSlide(r.data.slides[i], it.imageIdea), config.topic),
    );
    return Response.json({ slides, quality: { remainingIssues: issues.length, retried } });
  } catch (e) {
    return errorResponse(e);
  }
}
