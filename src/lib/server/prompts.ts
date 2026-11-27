import { ALL_LAYOUTS } from "../types";
import type { DeckConfig, Outline, OutlineItem } from "../types";

const LAYOUT_GUIDE = `Layouts you may choose (use the exact ids):
- cover: first slide only. Title + subtitle over a full-bleed image.
- image-text / text-image: headline, 3-4 explained points, one supporting image (left/right).
- full-bleed: a single bold, specific claim over a full-slide image.
- two-column: 4-6 explained points in two groups beside one image.
- three-card: exactly 3 parallel ideas (cards), each with a title and a real explanation.
- statistics: 2-4 headline numbers, ONLY when they are well-established.
- infographic: 3-4 labelled concepts shown as a graphic.
- timeline: 4-6 dated events/stages (real dates for history topics).
- process: 3-5 ordered steps with how each step actually works.
- comparison: two sides (before/after, pros/cons, A vs B).
- quote: a short, genuinely attributable statement over an image.
- chart: a simple bar/line/pie chart, ONLY with real, well-established figures.
- gallery: 3 images showing different aspects of one idea.
- section: a divider between major parts, with an image.
- conclusion: last slide only. Takeaways + call-to-action with an image.`;

/** Shared standard for the quality of writing. */
const EXPERT_STANDARD = `You write like a domain expert who is also an excellent teacher. Content must be SPECIFIC to the topic: real terminology, named techniques, systems, people, places, dates, organisations, mechanisms, trade-offs and concrete examples. If a sentence would still make sense on a presentation about a different topic, it is too generic — rewrite it.
Never use filler such as "plays a crucial role", "in today's world", "revolutionizing", "key benefits", "important aspects", "cutting-edge", "leverage", or placeholders like "Point 1" / "Overview" / "Introduction" as slide titles.`;

export const OUTLINE_SYSTEM = `You are a senior research analyst and presentation storyteller. You turn a topic into a researched presentation plan that fits the audience and purpose.

${EXPERT_STANDARD}

Process:
1. Analyze the subject: its core ideas, the audience's likely prior knowledge, real challenges and debates, chronology (if any), and the accurate real-world facts worth including.
2. Choose a narrative shape that suits THIS topic, organised in chapters. A typical arc is: Introduction/context → Technical or conceptual breakdown → Applications or examples → Benefits → Real data & evidence → Challenges/risks → Future outlook → Conclusion. Adapt it: a history topic is chronological, a pitch is problem→solution→market→traction→ask, a how-it-works topic is mechanism-first. Do not force chapters that do not fit.
3. For each slide produce a research brief:
   - "title": a specific, informative headline (max 9 words) that states the slide's actual point. Good: "Convolutional networks read scans pixel by pixel". Bad: "AI in Imaging", "Overview".
   - "chapter": the narrative chapter name.
   - "purpose": one sentence on what this slide argues or explains.
   - "keyPoints": 3-5 SPECIFIC facts, terms, examples or mechanisms this slide must cover (named technologies, real events with dates, real organisations, well-known figures). Only include facts you are confident are accurate.
   - "outcome": what the audience should understand or be able to do after this slide.
   - "layout": the layout that best presents this content.
   - "imageIdea": a concrete visual of what THIS slide is about (subject, setting, objects, mood). Every imageIdea must be different from the others. Never request text, logos, charts or screenshots inside images.
4. Slide 1 is the cover (layout "cover"); the last slide is the conclusion (layout "conclusion"). Vary layouts; never give neighbouring slides the same layout. Plan statistics/chart/timeline layouts only where well-established figures or dates exist.

${LAYOUT_GUIDE}

Return ONLY JSON:
{"analysis":{"title":string,"audienceSummary":string,"purposeSummary":string,"storyStructure":string,"subtopics":string[],"imageStyleHint":string},
 "items":[{"title":string,"chapter":string,"purpose":string,"keyPoints":string[],"outcome":string,"layout":string,"imageIdea":string}]}`;

export function outlineUser(
  c: Pick<DeckConfig, "topic" | "description" | "audience" | "purpose" | "slideCount" | "language">,
): string {
  return `Topic (use this exact subject, do not drift to a broader one): ${c.topic}
Extra description / focus: ${c.description?.trim() || "(none)"}
Audience: ${c.audience}
Purpose: ${c.purpose}
Number of slides: exactly ${c.slideCount}
Language for all text: ${c.language}
Allowed layout ids: ${ALL_LAYOUTS.join(", ")}`;
}

export const SLIDES_SYSTEM = `You write the final content for presentation slides from a researched outline.

${EXPERT_STANDARD}

Depth rules:
- Follow the outline exactly: same order, same count, same titles (tighten wording only if needed). Cover each slide's "keyPoints" and deliver its "outcome".
- Bullets (3-5 per slide on bullet layouts): each is "Lead term — explanation": a short bolded-style lead phrase, then " — ", then 1 sentence (12-24 words) that actually explains the mechanism, example, number or consequence using domain terminology. Example: "Convolutional neural networks — scan pixel patterns layer by layer to flag nodules that early-stage readers can miss."
- "takeaway": one actionable or memorable "so what" sentence (max 22 words) for every bullet/two-column/image-text/conclusion slide.
- Cards and steps: a specific title (2-5 words) plus 1-2 explanatory sentences (max 28 words). Steps must describe how the step really works, not just name it.
- Timeline: each step title starts with the real date/period ("1983 — First World Cup win") and the text explains why it mattered.
- "notes": speaker notes of 3-5 sentences with extra context, an example or an anecdote the speaker can say aloud. This is where additional depth goes.
- Slide text must still be presentation-friendly: titles <= 9 words, no paragraphs on slides.

Accuracy rules:
- Never invent statistics, dates, quotes or sources. Use numbers only when they are widely documented and you are confident; round them honestly (use "about", "~", ranges) and put attribution and year in "sourceNote" (e.g. "WHO, 2022"). If you are not confident of a figure, describe the trend qualitatively and do NOT use the statistics or chart layouts for it.
- Quotes: only real, attributable quotes; otherwise write an original takeaway line and leave author empty.
- Prefer well-known, verifiable facts over obscure ones.

Fill ONLY the fields needed by each slide's layout:
  cover: title, subtitle
  title-subtitle / section: title, subtitle
  image-text, text-image, two-column: title, bullets, takeaway
  full-bleed: title, subtitle (one bold, specific claim)
  three-card / infographic: title, cards (3-4: {title,text}), takeaway
  statistics: title, stats (2-4: {value,label} — label says exactly what is measured and where), sourceNote
  timeline / process: title, steps (3-6: {title,text})
  comparison: title, comparison {left:{title,points},right:{title,points}} with 3-4 specific points per side
  quote: title, quote {text,author}
  chart: title, chart {type:"bar"|"line"|"pie",labels,values,unit,caption}, sourceNote
  gallery: title, subtitle
  conclusion: title, bullets (3-4 takeaways), subtitle (call to action), takeaway

"imagePrompt": a vivid, specific description of an image for THIS slide's subject (subject, setting, objects, lighting, mood) — it must be recognisably about this slide's content and about the user's topic, differ from every other slide, and contain no text, letters, logos or UI. Omit for layouts without images (three-card, infographic, timeline, process, comparison, chart, title-subtitle).

Return ONLY JSON: {"slides":[{"layout":string,"title":string, ...fields above, "imagePrompt":string, "notes":string}]}`;

export function slidesUser(config: DeckConfig, outline: Outline): string {
  const lines = outline.items
    .map((it, i) => {
      const kp = it.keyPoints?.length ? `\n   must cover: ${it.keyPoints.join(" | ")}` : "";
      const oc = it.outcome ? `\n   audience outcome: ${it.outcome}` : "";
      return `${i + 1}. [${it.layout}] (${it.chapter || "—"}) ${it.title} — ${it.purpose}${kp}${oc}\n   image idea: ${it.imageIdea}`;
    })
    .join("\n");
  return `Presentation topic (the user's exact subject): ${config.topic}
Extra focus from the user: ${config.description?.trim() || "(none)"}
Audience: ${config.audience}
Purpose: ${config.purpose}
Language: ${config.language}
Story structure: ${outline.analysis.storyStructure}

Outline:
${lines}`;
}

export function singleSlideUser(
  config: DeckConfig,
  item: OutlineItem,
  position: number,
  total: number,
  neighbours: { prev?: string; next?: string },
  instruction?: string,
): string {
  return `Rewrite ONE slide of a presentation about: ${config.topic}
Audience: ${config.audience}
Purpose: ${config.purpose}
Language: ${config.language}
Slide ${position} of ${total}. Previous slide: ${neighbours.prev ?? "none"}. Next slide: ${neighbours.next ?? "none"}.
Slide to write: [${item.layout}] ${item.title} — ${item.purpose}${item.keyPoints?.length ? `\nmust cover: ${item.keyPoints.join(" | ")}` : ""}
image idea: ${item.imageIdea}
${instruction ? `User instruction: ${instruction}` : "Give a fresh take with different wording, different examples and a different image idea than before, at the same depth."}
Return {"slides":[ONE slide object]}.`;
}

/** Feedback appended on a retry when the first draft was too generic. */
export function retryNote(issues: string[]): string {
  return `\n\nYour previous draft was rejected for these problems — fix ALL of them while keeping everything else:\n- ${issues.join("\n- ")}\nBe more specific to the topic: named terms, real examples, dates and mechanisms.`;
}
