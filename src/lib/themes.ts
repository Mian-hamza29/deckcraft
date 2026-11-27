import type { ThemeId } from "./types";

export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
  /** Slide background for light content slides. */
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  /** Dark slide (covers, sections) colors, used when there is no image. */
  darkBg: string;
  onDark: string;
  headingFont: string;
  bodyFont: string;
  headingWeight: number;
  headingCase: "none" | "uppercase";
  radius: number; // px at 1280 base
  shadow: string;
  /** Text appended to every image prompt so images share one visual treatment. */
  imageStyle: string;
  /** Default dark overlay on full-bleed slides. */
  overlay: number;
  /** Decorative shape style. */
  shape: "none" | "bar" | "circle" | "grid" | "corner";
  /** pptx font fallbacks (installed on most machines). */
  pptxHeadingFont: string;
  pptxBodyFont: string;
}

const sans = `"Inter", "Helvetica Neue", Arial, sans-serif`;

export const THEMES: Record<ThemeId, Theme> = {
  professional: {
    id: "professional",
    name: "Professional",
    description: "Navy and slate, calm and trustworthy.",
    bg: "#F7F8FA",
    surface: "#FFFFFF",
    text: "#14213D",
    muted: "#5B6478",
    accent: "#1F4E9C",
    accent2: "#E0A526",
    darkBg: "#14213D",
    onDark: "#FFFFFF",
    headingFont: `"Poppins", ${sans}`,
    bodyFont: sans,
    headingWeight: 700,
    headingCase: "none",
    radius: 14,
    shadow: "0 10px 30px rgba(20,33,61,.12)",
    imageStyle:
      "professional editorial photography, natural light, high detail, realistic, clean composition",
    overlay: 0.45,
    shape: "bar",
    pptxHeadingFont: "Calibri",
    pptxBodyFont: "Calibri",
  },
  minimal: {
    id: "minimal",
    name: "Minimal",
    description: "Lots of white space, quiet typography.",
    bg: "#FFFFFF",
    surface: "#F5F5F3",
    text: "#1A1A1A",
    muted: "#707070",
    accent: "#1A1A1A",
    accent2: "#B8B8B2",
    darkBg: "#1A1A1A",
    onDark: "#FFFFFF",
    headingFont: `"DM Sans", ${sans}`,
    bodyFont: `"DM Sans", ${sans}`,
    headingWeight: 500,
    headingCase: "none",
    radius: 4,
    shadow: "none",
    imageStyle:
      "minimalist photography, soft neutral tones, lots of negative space, simple subject, muted palette",
    overlay: 0.35,
    shape: "none",
    pptxHeadingFont: "Calibri Light",
    pptxBodyFont: "Calibri",
  },
  modern: {
    id: "modern",
    name: "Modern",
    description: "Bold type, vivid accent, rounded cards.",
    bg: "#F4F5FB",
    surface: "#FFFFFF",
    text: "#10112B",
    muted: "#60648A",
    accent: "#5B5CF0",
    accent2: "#FF6B8B",
    darkBg: "#12123A",
    onDark: "#FFFFFF",
    headingFont: `"Plus Jakarta Sans", ${sans}`,
    bodyFont: `"Plus Jakarta Sans", ${sans}`,
    headingWeight: 800,
    headingCase: "none",
    radius: 22,
    shadow: "0 14px 40px rgba(91,92,240,.18)",
    imageStyle:
      "modern contemporary photography with vibrant color grading, dynamic angle, crisp detail",
    overlay: 0.5,
    shape: "circle",
    pptxHeadingFont: "Calibri",
    pptxBodyFont: "Calibri",
  },
  creative: {
    id: "creative",
    name: "Creative",
    description: "Playful colour and expressive shapes.",
    bg: "#FFF6EC",
    surface: "#FFFFFF",
    text: "#2B1B3D",
    muted: "#7A6688",
    accent: "#F2552C",
    accent2: "#2EC4B6",
    darkBg: "#2B1B3D",
    onDark: "#FFF6EC",
    headingFont: `"Fredoka", "Poppins", ${sans}`,
    bodyFont: sans,
    headingWeight: 700,
    headingCase: "none",
    radius: 28,
    shadow: "0 12px 0 rgba(43,27,61,.9)",
    imageStyle:
      "vibrant colorful illustration, expressive shapes, playful flat design, bold colors, no text",
    overlay: 0.4,
    shape: "circle",
    pptxHeadingFont: "Trebuchet MS",
    pptxBodyFont: "Calibri",
  },
  corporate: {
    id: "corporate",
    name: "Corporate",
    description: "Structured, formal, business-ready.",
    bg: "#FFFFFF",
    surface: "#EEF2F6",
    text: "#102A43",
    muted: "#52667A",
    accent: "#0B7285",
    accent2: "#102A43",
    darkBg: "#0B2239",
    onDark: "#FFFFFF",
    headingFont: `"Source Sans 3", ${sans}`,
    bodyFont: `"Source Sans 3", ${sans}`,
    headingWeight: 700,
    headingCase: "none",
    radius: 6,
    shadow: "0 4px 14px rgba(16,42,67,.1)",
    imageStyle:
      "corporate business photography, modern office or industry context, polished, realistic, balanced lighting",
    overlay: 0.5,
    shape: "corner",
    pptxHeadingFont: "Calibri",
    pptxBodyFont: "Calibri",
  },
  academic: {
    id: "academic",
    name: "Academic",
    description: "Serif headings, restrained and scholarly.",
    bg: "#FBF9F4",
    surface: "#FFFFFF",
    text: "#22262E",
    muted: "#666B75",
    accent: "#7A1F2B",
    accent2: "#B88A3B",
    darkBg: "#2A1A1E",
    onDark: "#FBF9F4",
    headingFont: `"Merriweather", Georgia, serif`,
    bodyFont: `"Source Sans 3", ${sans}`,
    headingWeight: 700,
    headingCase: "none",
    radius: 4,
    shadow: "0 2px 10px rgba(0,0,0,.08)",
    imageStyle:
      "documentary photography or archival-style imagery, muted tones, scholarly, high detail, realistic",
    overlay: 0.5,
    shape: "bar",
    pptxHeadingFont: "Georgia",
    pptxBodyFont: "Calibri",
  },
  futuristic: {
    id: "futuristic",
    name: "Futuristic",
    description: "Dark UI, neon accents, tech feel.",
    bg: "#0B0E1A",
    surface: "#141A30",
    text: "#EAF0FF",
    muted: "#93A0C4",
    accent: "#22D3EE",
    accent2: "#A78BFA",
    darkBg: "#05070F",
    onDark: "#EAF0FF",
    headingFont: `"Space Grotesk", ${sans}`,
    bodyFont: `"Space Grotesk", ${sans}`,
    headingWeight: 700,
    headingCase: "none",
    radius: 16,
    shadow: "0 0 0 1px rgba(34,211,238,.35), 0 0 40px rgba(34,211,238,.15)",
    imageStyle:
      "futuristic cinematic imagery, dark background, neon cyan and violet lighting, high-tech, sleek, volumetric light",
    overlay: 0.55,
    shape: "grid",
    pptxHeadingFont: "Segoe UI",
    pptxBodyFont: "Segoe UI",
  },
  editorial: {
    id: "editorial",
    name: "Editorial",
    description: "Magazine-style serif and strong contrast.",
    bg: "#F3EFE8",
    surface: "#FFFFFF",
    text: "#141414",
    muted: "#5E5A52",
    accent: "#C8321E",
    accent2: "#141414",
    darkBg: "#141414",
    onDark: "#F3EFE8",
    headingFont: `"Playfair Display", Georgia, serif`,
    bodyFont: `"Inter", ${sans}`,
    headingWeight: 800,
    headingCase: "none",
    radius: 0,
    shadow: "none",
    imageStyle:
      "magazine editorial photography, dramatic lighting, strong composition, film grain, high contrast",
    overlay: 0.5,
    shape: "bar",
    pptxHeadingFont: "Georgia",
    pptxBodyFont: "Calibri",
  },
  pitch: {
    id: "pitch",
    name: "Pitch Deck",
    description: "Punchy, high-contrast, investor-ready.",
    bg: "#FFFFFF",
    surface: "#F1F4F9",
    text: "#0A1128",
    muted: "#4D5B78",
    accent: "#00A878",
    accent2: "#0A1128",
    darkBg: "#0A1128",
    onDark: "#FFFFFF",
    headingFont: `"Montserrat", ${sans}`,
    bodyFont: `"Inter", ${sans}`,
    headingWeight: 800,
    headingCase: "none",
    radius: 18,
    shadow: "0 10px 30px rgba(10,17,40,.12)",
    imageStyle:
      "startup product and team photography, bright and optimistic, modern, high energy, realistic",
    overlay: 0.5,
    shape: "bar",
    pptxHeadingFont: "Calibri",
    pptxBodyFont: "Calibri",
  },
};

export const THEME_LIST = Object.values(THEMES);

export const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fredoka:wght@500;700&family=Inter:wght@400;500;600;700&family=Merriweather:wght@400;700&family=Montserrat:wght@600;800&family=Playfair+Display:wght@700;800&family=Plus+Jakarta+Sans:wght@400;600;800&family=Poppins:wght@600;700&family=Source+Sans+3:wght@400;600;700&family=Space+Grotesk:wght@400;500;700&display=swap";
