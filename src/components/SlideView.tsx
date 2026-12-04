"use client";
import React, { useEffect, useRef, useState } from "react";
import type { AspectRatio, ChartData, Slide, SlideImage } from "@/lib/types";
import { THEMES, type Theme } from "@/lib/themes";
import type { ThemeId } from "@/lib/types";

export const DIMS: Record<AspectRatio, { w: number; h: number }> = {
  "16:9": { w: 1280, h: 720 },
  "4:3": { w: 1024, h: 768 },
  "1:1": { w: 900, h: 900 },
};

export interface SlideCtx {
  editable: boolean;
  onChange?: (patch: Partial<Slide>) => void;
  onRetryImage?: (imageId: string) => void;
  onSelectImage?: (imageId: string) => void;
  selectedImageId?: string | null;
  /** Hide interactive buttons (thumbnails, print, present). */
  static?: boolean;
}

/** Contenteditable text that commits on blur. */
function E({
  value,
  onCommit,
  ctx,
  tag = "div",
  className,
  style,
  placeholder,
}: {
  value: string;
  onCommit: (v: string) => void;
  ctx: SlideCtx;
  tag?: "div" | "span" | "h1" | "h2" | "p";
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
}) {
  const Tag = tag as React.ElementType;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.innerText !== value && document.activeElement !== ref.current) {
      ref.current.innerText = value;
    }
  }, [value]);
  if (!ctx.editable) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }
  return (
    <Tag
      ref={ref}
      className={`${className ?? ""} sl-edit`}
      style={style}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const t = e.currentTarget.innerText.replace(/\n{2,}/g, "\n").trim();
        if (t !== value) onCommit(t);
      }}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          (e.currentTarget as HTMLElement).blur();
        }
        e.stopPropagation();
      }}
    >
      {value}
    </Tag>
  );
}

function ImageBox({
  img,
  ctx,
  className,
  style,
  radius,
}: {
  img?: SlideImage;
  ctx: SlideCtx;
  className?: string;
  style?: React.CSSProperties;
  radius?: number | string;
}) {
  const selected = !!img && ctx.selectedImageId === img.id;
  const base: React.CSSProperties = { borderRadius: radius, ...style };
  const click = () => img && ctx.onSelectImage?.(img.id);
  if (!img) return <div className={`sl-img ${className ?? ""}`} style={base} />;
  return (
    <div
      className={`sl-img ${className ?? ""} ${selected ? "sl-img-selected" : ""}`}
      style={base}
      onClick={ctx.editable ? click : undefined}
    >
      {img.url && img.status !== "error" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={img.url}
          alt={img.prompt}
          loading="lazy"
          draggable={false}
          style={{ objectPosition: `${img.focalX}% ${img.focalY}%` }}
        />
      ) : img.status === "error" ? (
        <div className="sl-img-state sl-img-err">
          <b>Image failed</b>
          <span>{img.error}</span>
          {!ctx.static && ctx.onRetryImage && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                ctx.onRetryImage?.(img.id);
              }}
            >
              Retry
            </button>
          )}
        </div>
      ) : (
        <div className="sl-img-state sl-shimmer">
          <span>{img.status === "loading" ? "Generating image…" : "Queued"}</span>
        </div>
      )}
    </div>
  );
}

function Deco({ theme }: { theme: Theme }) {
  switch (theme.shape) {
    case "bar":
      return <div className="sl-deco sl-deco-bar" />;
    case "circle":
      return <div className="sl-deco sl-deco-circle" />;
    case "grid":
      return <div className="sl-deco sl-deco-grid" />;
    case "corner":
      return <div className="sl-deco sl-deco-corner" />;
    default:
      return null;
  }
}

function Chart({ chart }: { chart: ChartData }) {
  const W = 760,
    H = 340,
    pad = 36;
  const max = Math.max(...chart.values, 1);
  const n = chart.values.length;
  const colors = ["var(--accent)", "var(--accent2)", "#7aa2f7", "#f7a072", "#6bcB9d", "#c792ea"];
  if (chart.type === "pie") {
    const total = chart.values.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const r = 140,
      cx = 170,
      cy = 170;
    return (
      <svg viewBox="0 0 760 340" className="sl-chart">
        {chart.values.map((v, i) => {
          const a0 = (acc / total) * Math.PI * 2 - Math.PI / 2;
          acc += v;
          const a1 = (acc / total) * Math.PI * 2 - Math.PI / 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M${cx} ${cy} L${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}Z`;
          return <path key={i} d={d} fill={colors[i % colors.length]} stroke="var(--surface)" strokeWidth={3} />;
        })}
        {chart.labels.map((l, i) => (
          <g key={i} transform={`translate(380 ${50 + i * 36})`}>
            <rect width="18" height="18" rx="4" fill={colors[i % colors.length]} />
            <text x="28" y="14" fontSize="20" fill="var(--text)">
              {l}: {chart.values[i]}
              {chart.unit ?? ""}
            </text>
          </g>
        ))}
      </svg>
    );
  }
  const bw = (W - pad * 2) / n;
  const pts = chart.values.map((v, i) => [pad + bw * i + bw / 2, H - pad - (v / max) * (H - pad * 2)] as const);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="sl-chart">
      <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--muted)" strokeOpacity=".4" />
      {chart.type === "bar" &&
        chart.values.map((v, i) => {
          const h = (v / max) * (H - pad * 2);
          return (
            <g key={i}>
              <rect
                x={pad + bw * i + bw * 0.18}
                y={H - pad - h}
                width={bw * 0.64}
                height={h}
                rx="6"
                fill={colors[i % 2 === 0 ? 0 : 1]}
              />
              <text x={pad + bw * i + bw / 2} y={H - pad - h - 8} textAnchor="middle" fontSize="18" fill="var(--text)">
                {v}
                {chart.unit ?? ""}
              </text>
            </g>
          );
        })}
      {chart.type === "line" && (
        <>
          <polyline fill="none" stroke="var(--accent)" strokeWidth="4" points={pts.map((p) => p.join(",")).join(" ")} />
          {pts.map((p, i) => (
            <g key={i}>
              <circle cx={p[0]} cy={p[1]} r="7" fill="var(--accent)" />
              <text x={p[0]} y={p[1] - 14} textAnchor="middle" fontSize="18" fill="var(--text)">
                {chart.values[i]}
                {chart.unit ?? ""}
              </text>
            </g>
          ))}
        </>
      )}
      {chart.labels.map((l, i) => (
        <text key={i} x={pad + bw * i + bw / 2} y={H - 10} textAnchor="middle" fontSize="18" fill="var(--muted)">
          {l}
        </text>
      ))}
    </svg>
  );
}

function sizeFor(texts: string[], big = 26, small = 20): number {
  const len = texts.join(" ").length;
  if (len > 420) return Math.max(15, small - 4);
  if (len > 300) return Math.max(16, small - 2);
  if (len > 180) return small;
  return big;
}

function titleSizeFor(text: string, isXl: boolean, aspect: AspectRatio): React.CSSProperties | undefined {
  const len = text.trim().length;
  if (isXl) {
    if (len > 70) return { fontSize: aspect === "1:1" ? 44 : 50 };
    if (len > 45) return { fontSize: aspect === "1:1" ? 52 : 58 };
    return undefined;
  }
  if (len > 75) return { fontSize: aspect === "1:1" ? 32 : 34 };
  if (len > 52) return { fontSize: aspect === "1:1" ? 36 : 40 };
  return undefined;
}

export function SlideContent({
  slide,
  theme,
  aspect,
  ctx,
}: {
  slide: Slide;
  theme: Theme;
  aspect: AspectRatio;
  ctx: SlideCtx;
}) {
  const set = (patch: Partial<Slide>) => ctx.onChange?.(patch);
  const img0 = slide.images[0];
  const ov = (img: SlideImage | undefined) => img?.overlay ?? theme.overlay;
  const title = (cls = "", style?: React.CSSProperties) => {
    const isXl = cls.includes("sl-title-xl");
    const autoStyle = titleSizeFor(slide.title, isXl, aspect);
    return (
      <E
        tag="h1"
        value={slide.title}
        onCommit={(v) => set({ title: v })}
        ctx={ctx}
        className={`sl-title ${cls}`}
        style={{ ...autoStyle, ...style }}
      />
    );
  };
  const bullets = (slide.bullets ?? []).map((b, i) => (
    <li key={i}>
      <E
        tag="span"
        value={b}
        ctx={ctx}
        onCommit={(v) => {
          const next = [...(slide.bullets ?? [])];
          if (v) next[i] = v;
          else next.splice(i, 1);
          set({ bullets: next });
        }}
      />
    </li>
  ));
  const bfs = sizeFor([...(slide.bullets ?? []), slide.body ?? "", slide.title], 25, 19);
  const bgImage = (
    <>
      <ImageBox img={img0} ctx={ctx} className="sl-bg" />
      <div
        className="sl-scrim"
        style={{
          background: `linear-gradient(90deg, rgba(0,0,0,${ov(img0)}) 0%, rgba(0,0,0,${ov(img0) * 0.55}) 60%, rgba(0,0,0,${ov(img0) * 0.25}) 100%)`,
        }}
      />
    </>
  );

  switch (slide.layout) {
    case "cover":
      return (
        <div className="sl-root sl-dark">
          {bgImage}
          <div
            className="sl-scrim"
            style={{ background: `linear-gradient(0deg, rgba(0,0,0,${ov(img0) + 0.15}) 0%, rgba(0,0,0,0) 65%)` }}
          />
          <div className="sl-cover-text">
            <div className="sl-kicker-bar" />
            {title("sl-title-xl")}
            <E
              value={slide.subtitle ?? ""}
              placeholder="Subtitle"
              onCommit={(v) => set({ subtitle: v })}
              ctx={ctx}
              className="sl-subtitle"
            />
          </div>
        </div>
      );

    case "title-subtitle":
      return (
        <div className="sl-root">
          <Deco theme={theme} />
          <div className="sl-center-text">
            {title("sl-title-xl")}
            <E value={slide.subtitle ?? ""} placeholder="Subtitle" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-subtitle sl-muted" />
          </div>
        </div>
      );

    case "image-text":
    case "text-image":
      return (
        <div className={`sl-root sl-split ${slide.layout === "text-image" ? "sl-rev" : ""}`}>
          <Deco theme={theme} />
          <div className="sl-split-img">
            <ImageBox img={img0} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />
          </div>
          <div className="sl-split-text">
            {title()}
            <ul className="sl-bullets" style={{ fontSize: bfs }}>
              {bullets}
            </ul>
            {slide.body && (
              <E value={slide.body} onCommit={(v) => set({ body: v })} ctx={ctx} className="sl-body sl-muted" />
            )}
          </div>
        </div>
      );

    case "full-bleed":
      return (
        <div className="sl-root sl-dark">
          {bgImage}
          <div className="sl-bleed-text">
            <div className="sl-kicker-bar" />
            {title("sl-title-xl")}
            <E value={slide.subtitle ?? ""} placeholder="Supporting line" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-subtitle" />
          </div>
        </div>
      );

    case "two-column": {
      const b = slide.bullets ?? [];
      const half = Math.ceil(b.length / 2);
      const groups = [b.slice(0, half), b.slice(half)];
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-twocol">
            {groups.map((g, gi) => (
              <ul key={gi} className="sl-bullets" style={{ fontSize: sizeFor(g, 26, 21) }}>
                {g.map((t, i) => (
                  <li key={i}>
                    <E
                      tag="span"
                      value={t}
                      ctx={ctx}
                      onCommit={(v) => {
                        const next = [...b];
                        const idx = gi * half + i;
                        if (v) next[idx] = v;
                        else next.splice(idx, 1);
                        set({ bullets: next });
                      }}
                    />
                  </li>
                ))}
              </ul>
            ))}
            <ImageBox img={img0} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />
          </div>
        </div>
      );
    }

    case "three-card": {
      const cards = (slide.cards ?? []).slice(0, 3);
      const textFs = sizeFor(cards.map((c) => `${c.title} ${c.text}`), 20, 17);
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-cards">
            {cards.map((c, i) => (
              <div key={i} className="sl-card">
                <div className="sl-num">{i + 1}</div>
                <E value={c.title} ctx={ctx} className="sl-card-title" style={{ fontSize: textFs + 6 }} onCommit={(v) => { const next = [...(slide.cards ?? [])]; next[i] = { ...c, title: v }; set({ cards: next }); }} />
                <E value={c.text} ctx={ctx} className="sl-card-text sl-muted" style={{ fontSize: textFs }} onCommit={(v) => { const next = [...(slide.cards ?? [])]; next[i] = { ...c, text: v }; set({ cards: next }); }} />
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "infographic": {
      const cards = (slide.cards ?? []).slice(0, 4);
      const textFs = sizeFor(cards.map((c) => `${c.title} ${c.text}`), 19, 16);
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-info">
            <div className="sl-info-line" />
            {cards.map((c, i) => (
              <div key={i} className="sl-info-item">
                <div className="sl-info-dot">{i + 1}</div>
                <E value={c.title} ctx={ctx} className="sl-card-title" style={{ fontSize: textFs + 5 }} onCommit={(v) => { const next = [...(slide.cards ?? [])]; next[i] = { ...c, title: v }; set({ cards: next }); }} />
                <E value={c.text} ctx={ctx} className="sl-card-text sl-muted" style={{ fontSize: textFs }} onCommit={(v) => { const next = [...(slide.cards ?? [])]; next[i] = { ...c, text: v }; set({ cards: next }); }} />
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "statistics":
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-stats-wrap">
            <div className="sl-stats">
              {(slide.stats ?? []).slice(0, 4).map((s, i) => (
                <div key={i} className="sl-stat">
                  <E value={s.value} ctx={ctx} className="sl-stat-value" onCommit={(v) => { const stats = [...(slide.stats ?? [])]; stats[i] = { ...s, value: v }; set({ stats }); }} />
                  <E value={s.label} ctx={ctx} className="sl-stat-label sl-muted" onCommit={(v) => { const stats = [...(slide.stats ?? [])]; stats[i] = { ...s, label: v }; set({ stats }); }} />
                </div>
              ))}
            </div>
            <ImageBox img={img0} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />
          </div>
          {slide.sourceNote && <div className="sl-source">Source: {slide.sourceNote}</div>}
        </div>
      );

    case "timeline": {
      const steps = (slide.steps ?? []).slice(0, 6);
      const totalChars = steps.reduce((acc, s) => acc + s.title.length + s.text.length, 0);
      const dense = steps.length >= 5 || totalChars > 460;
      const med = steps.length >= 4 || totalChars > 300;
      const titleFs = dense ? 18 : med ? 20 : 23;
      const textFs = dense ? 14 : med ? 16 : 18;
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-timeline">
            <div className="sl-tl-line" />
            {steps.map((s, i) => (
              <div key={i} className="sl-tl-item">
                <div className="sl-tl-dot" />
                <div className="sl-tl-text">
                  <E value={s.title} ctx={ctx} className="sl-card-title" style={{ fontSize: titleFs }} onCommit={(v) => { const next = [...(slide.steps ?? [])]; next[i] = { ...s, title: v }; set({ steps: next }); }} />
                  <E value={s.text} ctx={ctx} className="sl-card-text sl-muted" style={{ fontSize: textFs }} onCommit={(v) => { const next = [...(slide.steps ?? [])]; next[i] = { ...s, text: v }; set({ steps: next }); }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "process": {
      const steps = (slide.steps ?? []).slice(0, 5);
      const textFs = sizeFor(steps.map((s) => `${s.title} ${s.text}`), 19, 16);
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-process">
            {steps.map((s, i, arr) => (
              <div key={i} className="sl-step">
                <div className="sl-step-head">
                  <span className="sl-num">{i + 1}</span>
                  {i < arr.length - 1 && <span className="sl-step-arrow">→</span>}
                </div>
                <E value={s.title} ctx={ctx} className="sl-card-title" style={{ fontSize: textFs + 5 }} onCommit={(v) => { const next = [...(slide.steps ?? [])]; next[i] = { ...s, title: v }; set({ steps: next }); }} />
                <E value={s.text} ctx={ctx} className="sl-card-text sl-muted" style={{ fontSize: textFs }} onCommit={(v) => { const next = [...(slide.steps ?? [])]; next[i] = { ...s, text: v }; set({ steps: next }); }} />
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "comparison": {
      const cmp = slide.comparison ?? { left: { title: "Option A", points: [] }, right: { title: "Option B", points: [] } };
      const cmpFs = sizeFor([...cmp.left.points, ...cmp.right.points], 21, 17);
      const side = (k: "left" | "right") => (
        <div className={`sl-cmp sl-cmp-${k}`}>
          <E
            value={cmp[k].title}
            ctx={ctx}
            className="sl-cmp-title"
            onCommit={(v) => set({ comparison: { ...cmp, [k]: { ...cmp[k], title: v } } })}
          />
          <ul className="sl-bullets" style={{ fontSize: cmpFs }}>
            {cmp[k].points.map((p, i) => (
              <li key={i}>
                <E
                  tag="span"
                  value={p}
                  ctx={ctx}
                  onCommit={(v) => {
                    const points = [...cmp[k].points];
                    if (v) points[i] = v;
                    else points.splice(i, 1);
                    set({ comparison: { ...cmp, [k]: { ...cmp[k], points } } });
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      );
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-cmp-wrap">
            {side("left")}
            <div className="sl-vs">VS</div>
            {side("right")}
          </div>
        </div>
      );
    }

    case "quote":
      return (
        <div className="sl-root sl-dark">
          {bgImage}
          <div className="sl-quote">
            <div className="sl-quote-mark">“</div>
            <E
              value={slide.quote?.text ?? slide.title}
              ctx={ctx}
              className="sl-quote-text"
              onCommit={(v) => set({ quote: { ...(slide.quote ?? { text: "" }), text: v } })}
            />
            {(slide.quote?.author || ctx.editable) && (
              <E
                value={slide.quote?.author ?? ""}
                placeholder="Attribution (optional)"
                ctx={ctx}
                className="sl-quote-author"
                onCommit={(v) => set({ quote: { text: slide.quote?.text ?? "", author: v } })}
              />
            )}
          </div>
        </div>
      );

    case "chart":
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-chart-card">{slide.chart && <Chart chart={slide.chart} />}</div>
          <div className="sl-source">
            {slide.chart?.caption}
            {slide.sourceNote ? ` · Source: ${slide.sourceNote}` : ""}
          </div>
        </div>
      );

    case "gallery":
      return (
        <div className="sl-root sl-pad">
          <Deco theme={theme} />
          {title()}
          <div className="sl-gallery">
            {slide.images.slice(0, 3).map((im) => (
              <ImageBox key={im.id} img={im} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />
            ))}
          </div>
          <E value={slide.subtitle ?? ""} placeholder="Caption" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-caption sl-muted" />
        </div>
      );

    case "section":
      return (
        <div className="sl-root sl-dark">
          {bgImage}
          <div className="sl-scrim" style={{ background: `rgba(0,0,0,${Math.min(0.35, ov(img0) * 0.6)})` }} />
          <div className="sl-section-text">
            <div className="sl-kicker-bar" />
            {title("sl-title-xl")}
            <E value={slide.subtitle ?? ""} placeholder="Subtitle" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-subtitle" />
          </div>
        </div>
      );

    case "conclusion":
      return (
        <div className="sl-root sl-conclusion sl-dark">
          <div className="sl-concl-text">
            <div className="sl-kicker-bar" />
            {title()}
            <ul className="sl-bullets" style={{ fontSize: sizeFor(slide.bullets ?? [], 26, 21) }}>
              {bullets}
            </ul>
            {(slide.subtitle || ctx.editable) && (
              <E value={slide.subtitle ?? ""} placeholder="Call to action" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-cta" />
            )}
          </div>
          <ImageBox img={img0} ctx={ctx} className="sl-concl-img" />
        </div>
      );
  }
}

export function themeVars(theme: Theme): React.CSSProperties {
  return {
    "--bg": theme.bg,
    "--surface": theme.surface,
    "--text": theme.text,
    "--muted": theme.muted,
    "--accent": theme.accent,
    "--accent2": theme.accent2,
    "--dark": theme.darkBg,
    "--on-dark": theme.onDark,
    "--hf": theme.headingFont,
    "--bf": theme.bodyFont,
    "--hw": theme.headingWeight,
    "--radius": `${theme.radius}px`,
    "--shadow": theme.shadow,
    "--hcase": theme.headingCase,
  } as React.CSSProperties;
}

/** Renders a slide at its logical size, scaled to fit its container's width. */
export default function SlideView({
  slide,
  themeId,
  aspect,
  ctx,
  className,
  fixedWidth,
}: {
  slide: Slide;
  themeId: ThemeId;
  aspect: AspectRatio;
  ctx?: Partial<SlideCtx>;
  className?: string;
  fixedWidth?: number;
}) {
  const theme = THEMES[themeId];
  const { w, h } = DIMS[aspect];
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(fixedWidth ? fixedWidth / w : 0.5);
  useEffect(() => {
    if (fixedWidth) {
      setScale(fixedWidth / w);
      return;
    }
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / w));
    ro.observe(el);
    setScale(el.clientWidth / w);
    return () => ro.disconnect();
  }, [w, fixedWidth]);

  const full: SlideCtx = { editable: false, ...ctx };
  return (
    <div
      ref={wrap}
      className={`slide-frame ${className ?? ""}`}
      style={{ width: fixedWidth ?? "100%", aspectRatio: `${w} / ${h}` }}
    >
      <div
        className={`slide ${theme.id === "futuristic" ? "slide-futuristic" : ""} ${ctx?.static ? "slide-static" : ""}`}
        style={{ ...themeVars(theme), width: w, height: h, transform: `scale(${scale})` }}
        data-aspect={aspect}
      >
        <SlideContent slide={slide} theme={theme} aspect={aspect} ctx={full} />
      </div>
    </div>
  );
}
