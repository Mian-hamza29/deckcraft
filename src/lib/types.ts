export type LayoutType =
  | "cover"
  | "title-subtitle"
  | "image-text"
  | "text-image"
  | "full-bleed"
  | "two-column"
  | "three-card"
  | "statistics"
  | "infographic"
  | "timeline"
  | "process"
  | "comparison"
  | "quote"
  | "chart"
  | "gallery"
  | "section"
  | "conclusion";

export type AspectRatio = "16:9" | "4:3" | "1:1";

export type ImageStatus = "idle" | "loading" | "ready" | "error";

export interface SlideImage {
  id: string;
  /** Slide-specific description used to generate or search the image. */
  prompt: string;
  url?: string;
  status: ImageStatus;
  error?: string;
  source?: "ai" | "upload";
  /** Focal point 0-100, used for object-position cropping. */
  focalX: number;
  focalY: number;
  /** 0-0.9 dark overlay strength for full-bleed / cover layouts. */
  overlay?: number;
}

export interface Card {
  title: string;
  text: string;
}
export interface Stat {
  value: string;
  label: string;
}
export interface Step {
  title: string;
  text: string;
}
export interface ChartData {
  type: "bar" | "line" | "pie";
  labels: string[];
  values: number[];
  unit?: string;
  caption?: string;
}
export interface ComparisonSide {
  title: string;
  points: string[];
}

export interface Slide {
  id: string;
  layout: LayoutType;
  title: string;
  subtitle?: string;
  body?: string;
  bullets?: string[];
  cards?: Card[];
  stats?: Stat[];
  steps?: Step[];
  quote?: { text: string; author?: string };
  comparison?: { left: ComparisonSide; right: ComparisonSide };
  chart?: ChartData;
  /** One actionable takeaway / "so what" line shown on content slides. */
  takeaway?: string;
  /** Short note about where a statistic comes from, if any. */
  sourceNote?: string;
  images: SlideImage[];
  notes?: string;
}

export interface DeckConfig {
  topic: string;
  description?: string;
  audience: string;
  purpose: string;
  slideCount: number;
  language: string;
  themeId: ThemeId;
  aspect: AspectRatio;
}

export type ThemeId =
  | "professional"
  | "minimal"
  | "modern"
  | "creative"
  | "corporate"
  | "academic"
  | "futuristic"
  | "editorial"
  | "pitch";

export interface Deck {
  id: string;
  title: string;
  config: DeckConfig;
  slides: Slide[];
  createdAt: number;
  updatedAt: number;
}

export interface TopicAnalysis {
  title: string;
  audienceSummary: string;
  purposeSummary: string;
  storyStructure: string;
  subtopics: string[];
  imageStyleHint: string;
}

export interface OutlineItem {
  title: string;
  /** Narrative chapter this slide belongs to (e.g. "Technical breakdown"). */
  chapter?: string;
  purpose: string;
  /** Specific facts, terms, examples or figures this slide must cover. */
  keyPoints?: string[];
  /** One sentence: what the audience should understand or be able to do after this slide. */
  outcome?: string;
  layout: LayoutType;
  imageIdea: string;
}

export interface Outline {
  analysis: TopicAnalysis;
  items: OutlineItem[];
}

export const LAYOUT_LABELS: Record<LayoutType, string> = {
  cover: "Image cover",
  "title-subtitle": "Title & subtitle",
  "image-text": "Image + text",
  "text-image": "Text + image",
  "full-bleed": "Full-bleed image",
  "two-column": "Two columns",
  "three-card": "Three cards",
  statistics: "Statistics",
  infographic: "Infographic",
  timeline: "Timeline",
  process: "Process",
  comparison: "Comparison",
  quote: "Quote",
  chart: "Chart",
  gallery: "Image gallery",
  section: "Section divider",
  conclusion: "Conclusion",
};

export const ALL_LAYOUTS = Object.keys(LAYOUT_LABELS) as LayoutType[];
