import PptxGenJS from "pptxgenjs";
import { errorResponse, ApiError } from "@/lib/server/openai";
import { readStored, sniffMime } from "@/lib/server/imageService";
import { THEMES } from "@/lib/themes";
import type { Deck, Slide, SlideImage } from "@/lib/types";

export const maxDuration = 60;

const DIMS = { "16:9": [1280, 720], "4:3": [1024, 768], "1:1": [900, 900] } as const;
const hex = (c: string) => c.replace("#", "").toUpperCase();

async function imageData(img?: SlideImage): Promise<string | null> {
  if (!img?.url || img.status === "error") return null;
  const m = img.url.match(/^\/api\/images\/([a-f0-9]+)$/);
  if (m) {
    const buf = await readStored(m[1]);
    if (!buf) return null;
    return `data:${sniffMime(buf)};base64,${buf.toString("base64")}`;
  }
  if (/^https?:\/\//i.test(img.url)) {
    try {
      const res = await fetch(img.url);
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return `data:${sniffMime(buf)};base64,${buf.toString("base64")}`;
    } catch {
      return null;
    }
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const deck = (await req.json()) as Deck;
    if (!deck?.slides?.length) throw new ApiError(400, "Presentation has no slides.");
    const theme = THEMES[deck.config.themeId] ?? THEMES.professional;
    const [PW, PH] = DIMS[deck.config.aspect] ?? DIMS["16:9"];
    const IW = (PW / 96) * 1; // inches at 96 dpi
    const IH = PH / 96;
    const k = (n: number) => (n / PW) * IW; // logical px -> inches (uniform scale)
    const fs = (px: number) => Math.max(8, Math.round(px * 0.75 * (IW / (PW / 96)))); // px -> pt

    const pptx = new PptxGenJS();
    pptx.defineLayout({ name: "DECK", width: IW, height: IH });
    pptx.layout = "DECK";
    pptx.title = deck.title;

    const C = {
      bg: hex(theme.bg),
      surface: hex(theme.surface),
      text: hex(theme.text),
      muted: hex(theme.muted),
      accent: hex(theme.accent),
      accent2: hex(theme.accent2),
      dark: hex(theme.darkBg),
      onDark: hex(theme.onDark),
    };
    const HF = theme.pptxHeadingFont;
    const BF = theme.pptxBodyFont;

    for (const s of deck.slides as Slide[]) {
      const sl = pptx.addSlide();
      const img = await imageData(s.images[0]);
      const dark = ["cover", "full-bleed", "quote", "section", "conclusion"].includes(s.layout);
      sl.background = { color: dark ? C.dark : C.bg };
      if (s.notes) sl.addNotes(s.notes);
      const P = 72;

      const title = (x: number, y: number, w: number, h: number, color: string, size = 44) =>
        sl.addText(s.title, { x: k(x), y: k(y), w: k(w), h: k(h), fontFace: HF, fontSize: fs(size), bold: true, color, valign: "top", fit: "shrink", margin: 0 });
      const bulletText = (items: string[], x: number, y: number, w: number, h: number, color: string, size = 24) => {
        const runs: PptxGenJS.TextProps[] = items.flatMap((raw): PptxGenJS.TextProps[] => {
          const clean = raw.replace(/\*\*(.*?)\*\*/g, "$1").trim();
          const m = clean.match(/^([^—:]{2,42}?)\s*(—|:)\s+([\s\S]+)$/);
          if (!m) {
            return [{ text: clean, options: { bullet: { indent: 18 }, breakLine: true, paraSpaceAfter: 10 } }];
          }
          const lead = `${m[1]}${m[2] === ":" ? ":" : " —"} `;
          return [
            { text: lead, options: { bold: true, bullet: { indent: 18 } } },
            { text: m[3], options: { breakLine: true, paraSpaceAfter: 10 } },
          ];
        });
        return sl.addText(runs, { x: k(x), y: k(y), w: k(w), h: k(h), fontFace: BF, fontSize: fs(size), color, valign: "top", fit: "shrink", margin: 0 });
      };
      const pic = (data: string | null, x: number, y: number, w: number, h: number) => {
        if (data) {
          sl.addImage({ data, x: k(x), y: k(y), w: k(w), h: k(h), sizing: { type: "cover", w: k(w), h: k(h) } });
        }
      };
      const takeawayBox = (text?: string, y = PH - 84) => {
        if (!text) return;
        sl.addShape(pptx.ShapeType.rect, { x: k(P), y: k(y), w: k(6), h: k(36), fill: { color: C.accent }, line: { color: C.accent, width: 0 } });
        sl.addText(text, { x: k(P + 16), y: k(y), w: k(PW - P * 2 - 16), h: k(36), fontFace: BF, bold: true, fontSize: fs(16), color: C.text, valign: "middle", fit: "shrink", margin: 0 });
      };
      const scrim = (alpha: number) =>
        sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: IW, h: IH, fill: { color: "000000", transparency: Math.round((1 - alpha) * 100) }, line: { color: "000000", width: 0, transparency: 100 } });
      const bgImage = () => {
        if (img) sl.addImage({ data: img, x: 0, y: 0, w: IW, h: IH, sizing: { type: "cover", w: IW, h: IH } });
        scrim(Math.max(0.25, (s.images[0]?.overlay ?? theme.overlay) + 0.1));
      };
      const accentBar = (x: number, y: number) =>
        sl.addShape(pptx.ShapeType.rect, { x: k(x), y: k(y), w: k(84), h: k(8), fill: { color: C.accent }, line: { color: C.accent, width: 0 } });

      switch (s.layout) {
        case "cover":
          bgImage();
          accentBar(88, PH - 330);
          title(88, PH - 300, PW - 208, 170, "FFFFFF", 66);
          if (s.subtitle) sl.addText(s.subtitle, { x: k(88), y: k(PH - 130), w: k(PW - 300), h: k(80), fontFace: BF, fontSize: fs(28), color: "FFFFFF", valign: "top", fit: "shrink", margin: 0 });
          break;
        case "title-subtitle":
          title(100, PH / 2 - 150, PW - 200, 180, C.text, 66);
          if (s.subtitle) sl.addText(s.subtitle, { x: k(100), y: k(PH / 2 + 50), w: k(PW - 200), h: k(100), fontFace: BF, fontSize: fs(28), color: C.muted, valign: "top", margin: 0 });
          break;
        case "image-text":
        case "text-image": {
          if (img) {
            const imgW = (PW - P * 2) * 0.44;
            const imgX = s.layout === "image-text" ? P : PW - P - imgW;
            const txtX = s.layout === "image-text" ? P + imgW + 56 : P;
            pic(img, imgX, P, imgW, PH - P * 2);
            title(txtX, P + 20, PW - P * 2 - imgW - 56, 130, C.text, 44);
            bulletText(s.bullets ?? [], txtX, P + 170, PW - P * 2 - imgW - 56, PH - P * 2 - 250, C.text, 22);
          } else {
            title(P, P + 20, PW - P * 2, 120, C.text, 44);
            bulletText(s.bullets ?? [], P, P + 165, PW - P * 2, PH - P * 2 - 245, C.text, 24);
          }
          takeawayBox(s.takeaway);
          break;
        }
        case "full-bleed":
        case "section":
          bgImage();
          accentBar(100, PH / 2 - 150);
          title(100, PH / 2 - 120, PW - 200, 200, "FFFFFF", 66);
          if (s.subtitle) sl.addText(s.subtitle, { x: k(100), y: k(PH / 2 + 100), w: k(PW - 300), h: k(100), fontFace: BF, fontSize: fs(28), color: "FFFFFF", valign: "top", fit: "shrink", margin: 0 });
          break;
        case "two-column": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const b = s.bullets ?? [];
          const half = Math.ceil(b.length / 2);
          const colW = img ? (PW - P * 2 - 80) * 0.36 : (PW - P * 2 - 48) * 0.48;
          bulletText(b.slice(0, half), P + 8, 190, colW, PH - 295, C.text, 21);
          bulletText(b.slice(half), P + 8 + colW + 40, 190, colW, PH - 295, C.text, 21);
          if (img) pic(img, PW - P - (PW - P * 2) * 0.26, 190, (PW - P * 2) * 0.26, PH - 300);
          takeawayBox(s.takeaway);
          break;
        }
        case "three-card":
        case "infographic": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const cards = (s.cards ?? []).slice(0, s.layout === "three-card" ? 3 : 4);
          const gap = 28;
          const w = (PW - P * 2 - gap * (cards.length - 1)) / cards.length;
          cards.forEach((c, i) => {
            const x = P + i * (w + gap);
            sl.addShape(pptx.ShapeType.roundRect, { x: k(x), y: k(200), w: k(w), h: k(PH - 310), fill: { color: C.surface }, line: { color: C.accent, width: 1 }, rectRadius: 0.1 });
            sl.addShape(pptx.ShapeType.ellipse, { x: k(x + 24), y: k(222), w: k(46), h: k(46), fill: { color: C.accent }, line: { color: C.accent, width: 0 } });
            sl.addText(String(i + 1), { x: k(x + 24), y: k(222), w: k(46), h: k(46), align: "center", valign: "middle", color: "FFFFFF", bold: true, fontFace: HF, fontSize: fs(22) });
            sl.addText(c.title, { x: k(x + 24), y: k(286), w: k(w - 48), h: k(68), fontFace: HF, bold: true, fontSize: fs(24), color: C.text, valign: "top", fit: "shrink", margin: 0 });
            sl.addText(c.text, { x: k(x + 24), y: k(362), w: k(w - 48), h: k(PH - 490), fontFace: BF, fontSize: fs(18), color: C.muted, valign: "top", fit: "shrink", margin: 0 });
          });
          takeawayBox(s.takeaway);
          break;
        }
        case "statistics": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const st = (s.stats ?? []).slice(0, 4);
          const areaW = img ? (PW - P * 2) * 0.58 : PW - P * 2;
          st.forEach((t, i) => {
            const col = i % 2,
              row = Math.floor(i / 2);
            const x = P + col * (areaW / 2 + 12),
              y = 200 + row * 200;
            sl.addShape(pptx.ShapeType.roundRect, { x: k(x), y: k(y), w: k(areaW / 2 - 12), h: k(180), fill: { color: C.surface }, line: { color: C.surface, width: 0 }, rectRadius: 0.1 });
            sl.addText(t.value, { x: k(x + 20), y: k(y + 14), w: k(areaW / 2 - 52), h: k(90), fontFace: HF, bold: true, fontSize: fs(54), color: C.accent, fit: "shrink", valign: "middle", margin: 0 });
            sl.addText(t.label, { x: k(x + 20), y: k(y + 108), w: k(areaW / 2 - 52), h: k(60), fontFace: BF, fontSize: fs(18), color: C.muted, valign: "top", fit: "shrink", margin: 0 });
          });
          if (img) pic(img, P + areaW + 40, 200, PW - P * 2 - areaW - 40, PH - 290);
          if (s.sourceNote) sl.addText(`Source: ${s.sourceNote}`, { x: k(P), y: k(PH - 60), w: k(PW - P * 2), h: k(30), fontFace: BF, fontSize: fs(14), color: C.muted, margin: 0 });
          break;
        }
        case "timeline":
        case "process": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const steps = (s.steps ?? []).slice(0, s.layout === "process" ? 5 : 6);
          const gap = 20;
          const w = (PW - P * 2 - gap * (steps.length - 1)) / steps.length;
          if (s.layout === "timeline")
            sl.addShape(pptx.ShapeType.rect, { x: k(P), y: k(PH / 2 + 40), w: k(PW - P * 2), h: k(4), fill: { color: C.accent }, line: { color: C.accent, width: 0 } });
          steps.forEach((t, i) => {
            const x = P + i * (w + gap);
            if (s.layout === "process") {
              sl.addShape(pptx.ShapeType.roundRect, { x: k(x), y: k(220), w: k(w), h: k(PH - 320), fill: { color: C.surface }, line: { color: C.surface, width: 0 }, rectRadius: 0.1 });
              sl.addText(String(i + 1), { x: k(x + 18), y: k(238), w: k(46), h: k(46), shape: pptx.ShapeType.ellipse, fill: { color: C.accent }, align: "center", valign: "middle", color: "FFFFFF", bold: true, fontFace: HF, fontSize: fs(22) });
              sl.addText(t.title, { x: k(x + 18), y: k(300), w: k(w - 36), h: k(70), fontFace: HF, bold: true, fontSize: fs(22), color: C.text, valign: "top", fit: "shrink", margin: 0 });
              sl.addText(t.text, { x: k(x + 18), y: k(378), w: k(w - 36), h: k(PH - 500), fontFace: BF, fontSize: fs(17), color: C.muted, valign: "top", fit: "shrink", margin: 0 });
            } else {
              const up = i % 2 === 0;
              sl.addShape(pptx.ShapeType.ellipse, { x: k(x), y: k(PH / 2 + 30), w: k(24), h: k(24), fill: { color: C.accent }, line: { color: C.bg, width: 2 } });
              const ty = up ? 200 : PH / 2 + 80;
              sl.addText(
                [
                  { text: t.title, options: { bold: true, fontFace: HF, fontSize: fs(22), color: C.text, breakLine: true } },
                  { text: t.text, options: { fontFace: BF, fontSize: fs(17), color: C.muted } },
                ],
                { x: k(x), y: k(ty), w: k(w), h: k(up ? PH / 2 - 190 : PH / 2 - 150), valign: up ? "bottom" : "top", fit: "shrink", margin: 0 },
              );
            }
          });
          break;
        }
        case "comparison": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const cmp = s.comparison;
          if (cmp) {
            const w = (PW - P * 2 - 80) / 2;
            (["left", "right"] as const).forEach((side, i) => {
              const x = P + i * (w + 80);
              sl.addShape(pptx.ShapeType.roundRect, { x: k(x), y: k(200), w: k(w), h: k(PH - 280), fill: { color: C.surface }, line: { color: i ? C.accent2 : C.accent, width: 2 }, rectRadius: 0.1 });
              sl.addText(cmp[side].title, { x: k(x + 28), y: k(222), w: k(w - 56), h: k(60), fontFace: HF, bold: true, fontSize: fs(28), color: C.text, margin: 0 });
              bulletText(cmp[side].points, x + 28, 296, w - 56, PH - 400, C.text, 21);
            });
            sl.addText("VS", { x: k(P + w + 8), y: k(PH / 2 - 10), w: k(64), h: k(64), shape: pptx.ShapeType.ellipse, fill: { color: C.text }, color: C.bg, bold: true, align: "center", valign: "middle", fontFace: HF, fontSize: fs(20) });
          }
          break;
        }
        case "quote":
          bgImage();
          sl.addText(`“${s.quote?.text ?? s.title}”`, { x: k(120), y: k(PH / 2 - 190), w: k(PW - 240), h: k(320), fontFace: HF, bold: true, fontSize: fs(44), color: "FFFFFF", valign: "middle", fit: "shrink", margin: 0 });
          if (s.quote?.author) sl.addText(`— ${s.quote.author}`, { x: k(120), y: k(PH / 2 + 150), w: k(PW - 240), h: k(50), fontFace: BF, fontSize: fs(24), color: "FFFFFF", margin: 0 });
          break;
        case "chart": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const ch = s.chart;
          const hasData = !!ch && ch.labels.length >= 2 && ch.values.length >= 2 && !ch.values.every((v) => v === 0);
          if (hasData && ch) {
            const type = ch.type === "line" ? pptx.ChartType.line : ch.type === "pie" ? pptx.ChartType.pie : pptx.ChartType.bar;
            sl.addChart(type, [{ name: ch.caption || s.title, labels: ch.labels, values: ch.values }], {
              x: k(P), y: k(185), w: k(PW - P * 2), h: k(PH - 285),
              chartColors: [C.accent, C.accent2, "7AA2F7", "F7A072", "6BCB9D", "C792EA"],
              showLegend: ch.type === "pie", legendPos: "r", showValue: true,
              catAxisLabelColor: C.muted, valAxisLabelColor: C.muted,
              valGridLine: { color: C.muted, style: "dash", size: 0.5 },
              ...(ch.unit ? { valAxisLabelFormatCode: `0"${ch.unit}"` } : {}),
            });
          } else {
            const fallback = s.bullets?.length ? s.bullets : [ch?.caption, s.subtitle, s.body, s.takeaway].filter((x): x is string => !!x);
            bulletText(fallback, P + 8, 195, PW - P * 2, PH - 290, C.text, 24);
          }
          const note = [s.chart?.caption, s.sourceNote ? `Source: ${s.sourceNote}` : ""].filter(Boolean).join(" · ");
          if (note) sl.addText(note, { x: k(P), y: k(PH - 60), w: k(PW - P * 2), h: k(30), fontFace: BF, fontSize: fs(14), color: C.muted, margin: 0 });
          break;
        }
        case "gallery": {
          title(P + 8, 56, PW - P * 2, 110, C.text, 44);
          const loaded: string[] = [];
          for (let i = 0; i < 3; i++) {
            const data = await imageData(s.images[i]);
            if (data) loaded.push(data);
          }
          if (loaded.length > 0) {
            const w = (PW - P * 2 - 24 * (loaded.length - 1)) / loaded.length;
            loaded.forEach((data, i) => pic(data, P + i * (w + 24), 190, w, PH - 330));
          }
          if (s.subtitle) sl.addText(s.subtitle, { x: k(P), y: k(PH - 120), w: k(PW - P * 2), h: k(60), fontFace: BF, fontSize: fs(22), color: C.muted, margin: 0 });
          break;
        }
        case "conclusion": {
          const split = img ? PW * 0.6 : PW - 88;
          if (img) sl.addImage({ data: img, x: k(split), y: 0, w: IW - k(split), h: IH, sizing: { type: "cover", w: IW - k(split), h: IH } });
          accentBar(88, 130);
          title(88, 160, split - 150, 140, C.onDark, 50);
          bulletText(s.bullets ?? [], 88, 320, split - 150, PH - 480, C.onDark, 23);
          if (s.subtitle) sl.addText(s.subtitle, { x: k(88), y: k(PH - 120), w: k(split - 150), h: k(60), fontFace: BF, bold: true, fontSize: fs(24), color: C.accent, margin: 0 });
          break;
        }
      }
    }

    const out = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
    return new Response(new Uint8Array(out), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": 'attachment; filename="presentation.pptx"',
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
