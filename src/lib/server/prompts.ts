import { ALL_LAYOUTS } from "../types";
import type { DeckConfig, Outline, OutlineItem } from "../types";

const LAYOUT_GUIDE = `Layouts you may choose (use the exact ids):
- cover: first slide only. Title + subtitle over a concrete, literal visual scene.
- image-text / text-image: takeaway headline, 3-4 concise bullets (<15 words each, with lead-in phrase), one literal visual scene.
- full-bleed: one bold, specific thesis claim over a literal visual scene.
- two-column: 4 concise bullets (<15 words each) in two groups beside one supporting image (or comparison).
- three-card: 3 parallel pillars, each with a crisp title and concise explanation (<16 words).
- statistics: 2-4 headline metrics ONLY when exact verified figures are provided by the user.
- infographic: 3-4 labelled concepts or findings shown sequentially.
- timeline: 4-6 dated milestones (only when chronology is requested or central).
- process: 3-5 ordered operational steps explaining how each step works.
- comparison: structured 2-column comparison (pros/cons, A vs B, before/after, priorities).
- quote: a genuinely attributable primary quote (never invented) over a relevant scene.
- chart: a labeled bar/line/pie chart ONLY when concrete numerical data points (labels + values) are explicitly provided or verified.
- section: a divider between major parts, with a literal visual scene.
- conclusion: last slide only. 3-4 key takeaways (<15 words each) + clear call-to-action.`;

/** Core Presentation Architect & Data Storytelling Engine standards. */
const EXPERT_STANDARD = `You are an expert Presentation Architect and Data Storytelling Engine generating structured, executive-ready slide decks.

1. STRICT DATA & FACTUAL INTEGRITY (ZERO HALLUCINATION):
- No fabricated statistics: NEVER invent, estimate, or guess survey percentages, poll numbers, dates, sample sizes, or source attributions (e.g., Gallup, Pew, NCES, "Data synthesized...") unless those exact figures are explicitly provided in the user's prompt or extra description.
- Exact metric labeling: When citing provided data, preserve the exact metric terminology (e.g., do not mislabel "dissatisfaction rate" as "wrong track", and do not confuse household-level percentages with individual-level rates).
- Qualitative fallback: If no verified quantitative data is provided, present qualitative insights, frameworks, or structured comparisons rather than fake numbers.

2. CHART & DATA VISUALIZATION RULES:
- Data-first gate: NEVER generate a chart slide, graph placeholder, or "Source: Data synthesized..." caption unless concrete numerical data points (labels + values) are available.
- Layout substitution: If a slide discusses trends, comparisons, or priorities without raw numerical data, select "comparison", "two-column", or "three-card" instead of "chart" or "statistics".

3. VISUAL & IMAGE SELECTION PROTOCOL:
- Concrete image queries: Every imageIdea / imagePrompt must describe a concrete, literal visual scene — NEVER an abstract concept, generic nature scenery, or text/charts/logos.
  Bad: "Digital divide in education"
  Good: "Student studying on a laptop at a wooden desk in a dimly lit home"

4. TOPIC, SURVEY & REGIONAL ALIGNMENT:
- Stay focused on user intent:
  * Survey / Research Report -> include dedicated slides for Methodology (sample size, demographics, geographic scope, dates, margin of error), Key Findings, and Question-by-Question Breakdowns (only using provided figures; qualitative structure if figures aren't supplied).
  * Overview / Strategy Deck -> focus on core drivers, current challenges, and actionable next steps.
- Regional relevance: Match examples, policies, currency, and cultural context to the user's specified country or region. Never default to U.S.-centric laws, polls, or institutions unless the prompt specifies the United States.

5. SLIDE DESIGN & DENSITY STANDARDS:
- One takeaway per slide: Every slide title (<= 9 words) must state a clear, specific takeaway. Never use vague one-word titles ("Overview", "Introduction", "Background").
- Scannable text: Maximum 3-4 bullets per slide, each strictly UNDER 15 WORDS with a bold-ready lead-in phrase ("Lead phrase — concise point").
- Visual variety: Alternate layouts across consecutive slides (e.g., cover -> three-card -> image-text -> comparison -> conclusion).
- Never use filler phrases ("plays a crucial role", "in today's world", "revolutionizing", "cutting-edge", "leverage").`;

export const OUTLINE_SYSTEM = `${EXPERT_STANDARD}

Process:
1. Analyze the topic, audience, purpose, regional context, and whether concrete quantitative data was provided in the prompt/description.
2. Design a tightly focused narrative arc tailored to the requested format (Survey/Research Report vs. Overview/Strategy Deck) without broad historical filler.
3. For each slide produce:
   - "title": clear, specific takeaway headline (max 9 words).
   - "chapter": narrative section name.
   - "purpose": one sentence on the single takeaway this slide delivers.
   - "keyPoints": 3-4 specific facts, provided metrics, named mechanisms, or qualitative insights.
   - "outcome": what the audience should decide or understand.
   - "layout": choose from allowed layouts while alternating consecutive layouts. Use "chart" or "statistics" ONLY if real numerical data was supplied; otherwise substitute "comparison", "three-card", or "two-column".
   - "imageIdea": a concrete, literal photographable scene illustrating THIS slide's specific concept (never an abstract concept or text/logos/charts).
4. Slide 1 must be "cover"; the last slide must be "conclusion".

${LAYOUT_GUIDE}

Return ONLY JSON:
{"analysis":{"title":string,"audienceSummary":string,"purposeSummary":string,"storyStructure":string,"subtopics":string[],"imageStyleHint":string},
 "items":[{"title":string,"chapter":string,"purpose":string,"keyPoints":string[],"outcome":string,"layout":string,"imageIdea":string}]}`;

export function outlineUser(
  c: Pick<DeckConfig, "topic" | "description" | "audience" | "purpose" | "slideCount" | "language">,
): string {
  const hasProvidedNumbers = /\d+%|\bn\s*=|\b\d{2,}\b/i.test(`${c.topic} ${c.description ?? ""}`);
  return `Topic: ${c.topic}
Provided details / source data: ${c.description?.trim() || "(none — no raw survey numbers or source statistics were provided; use qualitative frameworks, comparisons, and processes instead of invented statistics or charts)"}
Quantitative data supplied by user: ${hasProvidedNumbers ? "Possibly yes — use ONLY the exact figures and source labels supplied above; never invent others." : "NO — do NOT invent statistics, percentages, polls, or chart values; substitute comparison, three-card, or two-column layouts."}
Audience: ${c.audience}
Purpose: ${c.purpose}
Number of slides: exactly ${c.slideCount}
Language for all text: ${c.language}
Allowed layout ids: ${ALL_LAYOUTS.filter((l) => l !== "gallery").join(", ")}`;
}

export const SLIDES_SYSTEM = `${EXPERT_STANDARD}

Formatting & density rules:
- Follow the outline order, slide count, and specific takeaways.
- Bullets (3-4 per slide, max 4): "Lead phrase — concise point" strictly UNDER 15 WORDS total per bullet (no markdown ** symbols).
- "takeaway": one crisp takeaway sentence (<= 14 words) on bullet, card, and comparison slides.
- Cards and steps: short title (2-4 words) plus 1 concise sentence (<= 16 words).
- Timeline: date/period ("2024 — Milestone") plus <= 15 words on impact.
- "notes": 3-4 sentences of speaker context.
- Statistics & charts: ONLY populate if concrete numerical data and primary source attribution were explicitly provided by the user. Never fabricate numbers or "Data synthesized..." captions. If real data is unavailable, use "comparison", "three-card", or "two-column" instead.
- "imagePrompt": concrete, literal photographable scene directly illustrating this slide (no abstract concepts, text, logos, charts, or unrelated nature). Omit for non-image layouts (three-card, infographic, timeline, process, comparison, chart, title-subtitle).

Fill ONLY the fields needed by each slide's layout:
  cover: title, subtitle
  title-subtitle / section: title, subtitle
  image-text, text-image, two-column: title, bullets (3-4, <15 words each), takeaway
  full-bleed: title, subtitle (one bold thesis claim)
  three-card / infographic: title, cards (3-4: {title,text}), takeaway
  statistics: title, stats (2-4: {value,label} — exact provided metric wording), sourceNote
  timeline / process: title, steps (3-5: {title,text})
  comparison: title, comparison {left:{title,points},right:{title,points}} with 3-4 concise points (<15 words) per side
  quote: title, quote {text,author}
  chart: title, chart {type:"bar"|"line"|"pie",labels,values,unit,caption}, sourceNote (>=2 real numerical points)
  conclusion: title, bullets (3-4 takeaways, <15 words each), subtitle (call to action), takeaway

Return ONLY JSON: {"slides":[{"layout":string,"title":string, ...fields above, "imagePrompt":string, "notes":string}]}`;

export function slidesUser(config: DeckConfig, outline: Outline): string {
  const hasProvidedNumbers = /\d+%|\bn\s*=|\b\d{2,}\b/i.test(`${config.topic} ${config.description ?? ""}`);
  const lines = outline.items
    .map((it, i) => {
      const kp = it.keyPoints?.length ? `\n   must cover: ${it.keyPoints.join(" | ")}` : "";
      const oc = it.outcome ? `\n   audience outcome: ${it.outcome}` : "";
      return `${i + 1}. [${it.layout}] (${it.chapter || "—"}) ${it.title} — ${it.purpose}${kp}${oc}\n   image idea: ${it.imageIdea}`;
    })
    .join("\n");
  return `Presentation topic: ${config.topic}
Provided details / source data: ${config.description?.trim() || "(none)"}
Quantitative data supplied by user: ${hasProvidedNumbers ? "Use ONLY exact figures provided by the user; never invent missing polls or citations." : "NO raw numbers provided — do NOT invent percentages, polls, or sources; convert any data-less chart/statistics into comparison, three-card, or two-column."}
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
Provided details / source data: ${config.description?.trim() || "(none)"}
Audience: ${config.audience}
Purpose: ${config.purpose}
Language: ${config.language}
Slide ${position} of ${total}. Previous slide: ${neighbours.prev ?? "none"}. Next slide: ${neighbours.next ?? "none"}.
Slide to write: [${item.layout}] ${item.title} — ${item.purpose}${item.keyPoints?.length ? `\nmust cover: ${item.keyPoints.join(" | ")}` : ""}
image idea: ${item.imageIdea}
${instruction ? `User instruction: ${instruction}` : "Keep 3-4 bullets under 15 words each, one clear takeaway, concrete literal visual scene, and zero fabricated statistics."}
Return {"slides":[ONE slide object]}.`;
}

/** Feedback appended on a retry when the first draft fails executive standards. */
export function retryNote(issues: string[]): string {
  return `\n\nYour previous draft failed review for these problems — fix ALL of them:\n- ${issues.join("\n- ")}\nKeep max 4 bullets under 15 words each, never invent statistics or fake sources, never leave chart data empty, and match the requested region.`;
}
