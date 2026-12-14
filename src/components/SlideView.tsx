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

function splitLead(text: string): { lead?: string; rest: string } {
  const clean = text.replace(/\*\*(.*?)\*\*/g, "$1").trim();
  const m = clean.match(/^([^—:]{2,42}?)\s*(—|:)\s+([\s\S]+)$/);
  if (!m) return { rest: clean };
  return { lead: `${m[1]}${m[2] === ":" ? ":" : " —"} `, rest: m[3] };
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
  boldLead,
}: {
  value: string;
  onCommit: (v: string) => void;
  ctx: SlideCtx;
  tag?: "div" | "span" | "h1" | "h2" | "p";
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  boldLead?: boolean;
}) {
  const Tag = tag as React.ElementType;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.innerText !== value && document.activeElement !== ref.current) {
      ref.current.innerText = value;
    }
  }, [value]);
  if (!ctx.editable) {
    if (boldLead) {
      const { lead, rest } = splitLead(value);
      return (
        <Tag className={className} style={style}>
          {lead && <strong style={{ fontWeight: 700 }}>{lead}</strong>}
          {rest}
        </Tag>
      );
    }
    return (
      <Tag className={className} style={style}>
        {value.replace(/\*\*(.*?)\*\*/g, "$1")}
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
  const hasReadyImg = !!img.url && img.status !== "error";
  return (
    <div
      className={`sl-img ${className ?? ""} ${selected ? "sl-img-selected" : ""}`}
      style={base}
      onClick={ctx.editable ? click : undefined}
    >
      {hasReadyImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={img.url}
          alt={img.prompt}
          loading="lazy"
          draggable={false}
          style={{ objectPosition: `${img.focalX}% ${img.focalY}%` }}
        />
      ) : img.status === "error" ? (
        !ctx.static ? (
          <div className="sl-img-state sl-img-err">
            <b>Visual unavailable</b>
            <span>{img.error}</span>
            {ctx.onRetryImage && (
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
        ) : null
      ) : !ctx.static ? (
        <div className="sl-img-state sl-shimmer">
          <span>{img.status === "loading" ? "Fetching visual…" : "Preparing visual…"}</span>
        </div>
      ) : null}
    </div>
  );
}

function Deco() {
  return null;
}

function Chart({ chart }: { chart: ChartData }) {
  const count = Math.min(chart.labels.length, chart.values.length);
  const labels = chart.labels.slice(0, count);
  const values = chart.values.slice(0, count).map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
  const unit = chart.unit ?? "";
  const colors = ["var(--accent)", "var(--accent2)", "#7aa2f7", "#f7a072", "#6bcB9d", "#c792ea"];

  if (chart.type === "pie") {
    const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    let acc = 0;
    const r = 132,
      cx = 165,
      cy = 170;
    return (
      <svg viewBox="0 0 760 340" className="sl-chart">
        {values.map((v, i) => {
          const val = Math.max(0, v);
          const a0 = (acc / total) * Math.PI * 2 - Math.PI / 2;
          acc += val;
          const a1 = (acc / total) * Math.PI * 2 - Math.PI / 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M${cx} ${cy} L${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}Z`;
          return <path key={i} d={d} fill={colors[i % colors.length]} stroke="var(--surface)" strokeWidth={3} />;
        })}
        {labels.map((l, i) => {
          const pct = Math.round((Math.max(0, values[i]) / total) * 100);
          const short = l.length > 26 ? `${l.slice(0, 24)}…` : l;
          return (
            <g key={i} transform={`translate(350 ${44 + i * 38})`}>
              <rect width="18" height="18" rx="4" fill={colors[i % colors.length]} />
              <text x="28" y="15" fontSize="18" fill="var(--text)">
                {short}: {values[i]}
                {unit} ({pct}%)
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  const W = 760,
    H = 340,
    left = 68,
    right = 24,
    top = 28,
    bottom = 48;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const rawMax = Math.max(...values, 1);
  const max = unit === "%" && rawMax <= 100 && rawMax >= 50 ? 100 : rawMax * 1.12;
  const bw = plotW / count;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const pts = values.map((v, i) => [left + bw * i + bw / 2, top + plotH - (Math.max(0, v) / max) * plotH] as const);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="sl-chart">
      {ticks.map((t, i) => {
        const y = top + plotH * (1 - t);
        const val = Math.round(max * t);
        return (
          <g key={i}>
            <line x1={left} y1={y} x2={W - right} y2={y} stroke="var(--muted)" strokeOpacity={t === 0 ? 0.55 : 0.18} />
            <text x={left - 10} y={y + 5} textAnchor="end" fontSize="14" fill="var(--muted)">
              {val}
              {unit}
            </text>
          </g>
        );
      })}
      <line x1={left} y1={top} x2={left} y2={top + plotH} stroke="var(--muted)" strokeOpacity=".45" />
      {chart.type === "bar" &&
        values.map((v, i) => {
          const h = (Math.max(0, v) / max) * plotH;
          return (
            <g key={i}>
              <rect
                x={left + bw * i + bw * 0.2}
                y={top + plotH - h}
                width={bw * 0.6}
                height={h}
                rx="6"
                fill={colors[i % 2 === 0 ? 0 : 1]}
              />
              <text x={left + bw * i + bw / 2} y={top + plotH - h - 7} textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--text)">
                {v}
                {unit}
              </text>
            </g>
          );
        })}
      {chart.type === "line" && (
        <>
          <polyline fill="none" stroke="var(--accent)" strokeWidth="4" points={pts.map((p) => p.join(",")).join(" ")} />
          {pts.map((p, i) => (
            <g key={i}>
              <circle cx={p[0]} cy={p[1]} r="6" fill="var(--accent)" />
              <text x={p[0]} y={p[1] - 12} textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--text)">
                {values[i]}
                {unit}
              </text>
            </g>
          ))}
        </>
      )}
      {labels.map((l, i) => {
        const maxChars = Math.max(8, Math.floor(bw / 9));
        const short = l.length > maxChars ? `${l.slice(0, maxChars - 1)}…` : l;
        return (
          <text key={i} x={left + bw * i + bw / 2} y={H - 14} textAnchor="middle" fontSize="15" fill="var(--muted)">
            {short}
          </text>
        );
      })}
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
        boldLead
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
          <Deco />
          <div className="sl-center-text">
            {title("sl-title-xl")}
            <E value={slide.subtitle ?? ""} placeholder="Subtitle" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-subtitle sl-muted" />
          </div>
        </div>
      );

    case "image-text":
    case "text-image": {
      const hideImg = !!ctx.static && (!img0?.url || img0.status === "error");
      return (
        <div className={`sl-root sl-split ${slide.layout === "text-image" ? "sl-rev" : ""}`}>
          {!hideImg && (
            <div className="sl-split-img">
              <ImageBox img={img0} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />
            </div>
          )}
          <div className="sl-split-text">
            {title()}
            <ul className="sl-bullets" style={{ fontSize: bfs }}>
              {bullets}
            </ul>
            {slide.body && (
              <E value={slide.body} onCommit={(v) => set({ body: v })} ctx={ctx} className="sl-body sl-muted" />
            )}
            {slide.takeaway && <div className="sl-takeaway">{slide.takeaway}</div>}
          </div>
        </div>
      );
    }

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
      const hideImg = !!ctx.static && (!img0?.url || img0.status === "error");
      return (
        <div className="sl-root sl-pad">
          {title()}
          <div className={`sl-twocol ${hideImg ? "sl-twocol-noimg" : ""}`}>
            {groups.map((g, gi) => (
              <ul key={gi} className="sl-bullets" style={{ fontSize: sizeFor(g, 24, 19) }}>
                {g.map((t, i) => (
                  <li key={i}>
                    <E
                      tag="span"
                      value={t}
                      boldLead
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
            {!hideImg && <ImageBox img={img0} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />}
          </div>
          {slide.takeaway && <div className="sl-takeaway">{slide.takeaway}</div>}
        </div>
      );
    }

    case "three-card": {
      const cards = (slide.cards ?? []).slice(0, 3);
      const textFs = sizeFor(cards.map((c) => `${c.title} ${c.text}`), 20, 17);
      return (
        <div className="sl-root sl-pad">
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
          {slide.takeaway && <div className="sl-takeaway">{slide.takeaway}</div>}
        </div>
      );
    }

    case "infographic": {
      const cards = (slide.cards ?? []).slice(0, 4);
      const textFs = sizeFor(cards.map((c) => `${c.title} ${c.text}`), 19, 16);
      return (
        <div className="sl-root sl-pad">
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
          {slide.takeaway && <div className="sl-takeaway">{slide.takeaway}</div>}
        </div>
      );
    }

    case "statistics": {
      const hideImg = !!ctx.static && (!img0?.url || img0.status === "error");
      return (
        <div className="sl-root sl-pad">
          {title()}
          <div className={`sl-stats-wrap ${hideImg ? "sl-stats-noimg" : ""}`}>
            <div className="sl-stats">
              {(slide.stats ?? []).slice(0, 4).map((s, i) => (
                <div key={i} className="sl-stat">
                  <E value={s.value} ctx={ctx} className="sl-stat-value" onCommit={(v) => { const stats = [...(slide.stats ?? [])]; stats[i] = { ...s, value: v }; set({ stats }); }} />
                  <E value={s.label} ctx={ctx} className="sl-stat-label sl-muted" onCommit={(v) => { const stats = [...(slide.stats ?? [])]; stats[i] = { ...s, label: v }; set({ stats }); }} />
                </div>
              ))}
            </div>
            {!hideImg && <ImageBox img={img0} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />}
          </div>
          {slide.sourceNote && <div className="sl-source">Source: {slide.sourceNote}</div>}
        </div>
      );
    }

    case "timeline": {
      const steps = (slide.steps ?? []).slice(0, 6);
      const totalChars = steps.reduce((acc, s) => acc + s.title.length + s.text.length, 0);
      const dense = steps.length >= 5 || totalChars > 460;
      const med = steps.length >= 4 || totalChars > 300;
      const titleFs = dense ? 18 : med ? 20 : 23;
      const textFs = dense ? 14 : med ? 16 : 18;
      return (
        <div className="sl-root sl-pad">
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
          {title()}
          <div className="sl-cmp-wrap">
            {side("left")}
            <div className="sl-vs">VS</div>
            {side("right")}
          </div>
          {slide.takeaway && <div className="sl-takeaway">{slide.takeaway}</div>}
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

    case "chart": {
      const hasChartData =
        !!slide.chart &&
        slide.chart.labels.length >= 2 &&
        slide.chart.values.length >= 2 &&
        !slide.chart.values.every((v) => v === 0);
      return (
        <div className="sl-root sl-pad">
          {title()}
          {hasChartData ? (
            <div className="sl-chart-card">
              <Chart chart={slide.chart!} />
            </div>
          ) : (
            <div className="sl-chart-card" style={{ alignItems: "flex-start", justifyContent: "flex-start", padding: "32px 36px" }}>
              <ul className="sl-bullets" style={{ fontSize: 22, marginTop: 0 }}>
                {(slide.bullets?.length
                  ? slide.bullets
                  : [slide.chart?.caption, slide.subtitle, slide.body, slide.takeaway].filter((x): x is string => !!x)
                ).map((item, idx) => (
                  <li key={idx}><span>{item}</span></li>
                ))}
              </ul>
            </div>
          )}
          <div className="sl-source">
            {slide.chart?.caption}
            {slide.sourceNote ? `${slide.chart?.caption ? " · " : ""}Source: ${slide.sourceNote}` : ""}
          </div>
        </div>
      );
    }

    case "gallery": {
      const readyImgs = slide.images.slice(0, 3).filter((im) => !ctx.static || (!!im.url && im.status !== "error"));
      return (
        <div className="sl-root sl-pad">
          {title()}
          <div className="sl-gallery">
            {readyImgs.map((im) => (
              <ImageBox key={im.id} img={im} ctx={ctx} radius="var(--radius)" style={{ boxShadow: "var(--shadow)" }} />
            ))}
          </div>
          <E value={slide.subtitle ?? ""} placeholder="Caption" onCommit={(v) => set({ subtitle: v })} ctx={ctx} className="sl-caption sl-muted" />
        </div>
      );
    }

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
