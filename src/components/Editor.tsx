"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { mutateDeck, useDeck, useSaveStatus } from "@/lib/client/deckStore";
import { enqueueMissing, imageStats, regenerateImage, retryFailed } from "@/lib/client/imageQueue";
import { apiSingleSlide, apiUpload } from "@/lib/client/api";
import { ALL_LAYOUTS, LAYOUT_LABELS, type AspectRatio, type Deck, type Outline, type Slide, type ThemeId } from "@/lib/types";
import { THEME_LIST } from "@/lib/themes";
import { blankSlide, changeLayout, ensureImages, IMAGE_SLOTS, uid } from "@/lib/layouts";
import SlideView from "./SlideView";

function useToast() {
  const [t, setT] = useState<{ msg: string; err?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = (msg: string, err = false) => {
    setT({ msg, err });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), 3500);
  };
  return { node: t && <div className={`toast ${t.err ? "err" : ""}`} role="status">{t.msg}</div>, show };
}

export default function Editor({ id }: { id: string }) {
  const router = useRouter();
  const deck = useDeck(id);
  const saveStatus = useSaveStatus();
  const [idx, setIdx] = useState(0);
  const [selImg, setSelImg] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const toast = useToast();

  // Resume any images that were still pending (e.g. after a reload).
  useEffect(() => {
    if (deck) enqueueMissing(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!deck]);

  const safeIdx = deck ? Math.min(idx, deck.slides.length - 1) : 0;
  const slide = deck?.slides[safeIdx];
  const stats = useMemo(() => imageStats(deck), [deck]);

  if (!deck || !slide) {
    return (
      <div style={{ padding: 60, textAlign: "center" }}>
        <h2 className="serif">Presentation not found</h2>
        <p>It may have been deleted, or it was created in a different browser.</p>
        <Link href="/" className="btn btn-primary">
          Back to DeckCraft
        </Link>
      </div>
    );
  }

  const update = (fn: (d: Deck) => Deck) => mutateDeck(id, fn);
  const patchSlide = (sid: string, patch: Partial<Slide>) =>
    update((d) => ({ ...d, slides: d.slides.map((s) => (s.id === sid ? { ...s, ...patch } : s)) }));
  const setSlides = (slides: Slide[]) => update((d) => ({ ...d, slides }));

  const selectedImage = slide.images.find((i) => i.id === selImg) ?? slide.images[0];

  function patchImage(imageId: string, patch: Partial<Slide["images"][number]>) {
    update((d) => ({
      ...d,
      slides: d.slides.map((s) =>
        s.id !== slide!.id ? s : { ...s, images: s.images.map((im) => (im.id === imageId ? { ...im, ...patch } : im)) },
      ),
    }));
  }

  function addSlide() {
    const s = blankSlide("image-text");
    const next = [...deck!.slides];
    next.splice(safeIdx + 1, 0, { ...s, images: s.images.map((im) => ({ ...im, prompt: "Describe the image for this slide" })) });
    setSlides(next);
    setIdx(safeIdx + 1);
    toast.show("Slide added. Edit its text, then set an image prompt and click Generate.");
  }

  function duplicateSlide() {
    const copy: Slide = JSON.parse(JSON.stringify(slide));
    copy.id = uid("s");
    copy.images = copy.images.map((im) => ({ ...im, id: uid("img") }));
    const next = [...deck!.slides];
    next.splice(safeIdx + 1, 0, copy);
    setSlides(next);
    setIdx(safeIdx + 1);
  }

  function deleteSlide() {
    if (deck!.slides.length <= 1) return toast.show("A presentation needs at least one slide.", true);
    if (!confirm("Delete this slide?")) return;
    setSlides(deck!.slides.filter((s) => s.id !== slide!.id));
    setIdx(Math.max(0, safeIdx - 1));
  }

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= deck!.slides.length) return;
    const next = [...deck!.slides];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    setSlides(next);
    setIdx(to);
  }

  async function regenerateSlide() {
    setBusy("slide");
    try {
      const d = deck!;
      const outline: Outline = {
        analysis: { title: d.title, audienceSummary: d.config.audience, purposeSummary: d.config.purpose, storyStructure: "", subtopics: [], imageStyleHint: "" },
        items: d.slides.map((s) => ({
          title: s.title,
          purpose: s.notes || s.title,
          layout: s.layout,
          imageIdea: s.images[0]?.prompt || s.title,
        })),
      };
      const fresh = await apiSingleSlide(d.config, outline, {
        index: safeIdx,
        prev: d.slides[safeIdx - 1]?.title,
        next: d.slides[safeIdx + 1]?.title,
        instruction: instruction.trim() || undefined,
      });
      const merged = ensureImages({ ...fresh, id: slide!.id, layout: slide!.layout });
      const fitted = merged.layout === fresh.layout ? merged : changeLayout(merged, merged.layout);
      update((dd) => ({ ...dd, slides: dd.slides.map((s) => (s.id === slide!.id ? fitted : s)) }));
      enqueueMissing(id);
      setInstruction("");
      toast.show("Slide regenerated.");
    } catch (e) {
      toast.show((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  async function uploadImage(file: File) {
    if (!selectedImage) return;
    setBusy("upload");
    try {
      const { url } = await apiUpload(file);
      patchImage(selectedImage.id, { url, status: "ready", source: "upload", error: undefined, focalX: 50, focalY: 50 });
      toast.show("Image replaced.");
    } catch (e) {
      toast.show((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  async function exportPptx() {
    setBusy("pptx");
    try {
      const res = await fetch("/api/export/pptx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deck),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Export failed.");
      const blob = await res.blob();
      if (blob.size < 1000) throw new Error("Export produced an empty file.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${deck!.title.replace(/[^\w\- ]+/g, "").slice(0, 60) || "presentation"}.pptx`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.show("PowerPoint downloaded.");
    } catch (e) {
      toast.show((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  const ctx = {
    editable: true,
    onChange: (p: Partial<Slide>) => patchSlide(slide.id, p),
    onRetryImage: (imageId: string) => regenerateImage(id, slide.id, imageId),
    onSelectImage: (imageId: string) => setSelImg(imageId),
    selectedImageId: selectedImage?.id ?? null,
  };

  return (
    <div className="editor">
      <div className="ed-top no-print">
        <Link href="/" className="btn btn-sm btn-ghost" aria-label="Back to home">
          ← Home
        </Link>
        <input
          className="ed-title"
          value={deck.title}
          aria-label="Presentation title"
          onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
        />
        <select
          className="select"
          style={{ width: 150 }}
          aria-label="Presentation style"
          value={deck.config.themeId}
          onChange={(e) => update((d) => ({ ...d, config: { ...d.config, themeId: e.target.value as ThemeId } }))}
        >
          {THEME_LIST.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select
          className="select"
          style={{ width: 90 }}
          aria-label="Aspect ratio"
          value={deck.config.aspect}
          onChange={(e) => update((d) => ({ ...d, config: { ...d.config, aspect: e.target.value as AspectRatio } }))}
        >
          <option>16:9</option>
          <option>4:3</option>
          <option>1:1</option>
        </select>
        {stats.pending > 0 && (
          <div className="banner">
            Generating images: {stats.ready}/{stats.total}
          </div>
        )}
        {stats.failed > 0 && (
          <div className="banner">
            {stats.failed} image{stats.failed > 1 ? "s" : ""} failed
            <button className="btn btn-sm" onClick={() => retryFailed(id)}>
              Retry all
            </button>
          </div>
        )}
        <div className="ed-spacer" />
        <span className="save-state" aria-live="polite">
          {saveStatus === "saving" ? "Saving…" : saveStatus === "failed" ? "Save failed (storage full?)" : "Saved"}
        </span>
        <button className="btn btn-sm" onClick={() => router.push(`/present?id=${id}&i=${safeIdx}`)}>
          ▶ Present
        </button>
        <button className="btn btn-sm" onClick={() => window.open(`/print?id=${id}`, "_blank")}>
          PDF
        </button>
        <button className="btn btn-sm btn-primary" disabled={busy === "pptx"} onClick={exportPptx}>
          {busy === "pptx" ? "Exporting…" : "Download PPTX"}
        </button>
      </div>

      <div className="ed-thumbs no-print" aria-label="Slides">
        {deck.slides.map((s, i) => (
          <button
            key={s.id}
            className={`thumb ${i === safeIdx ? "on" : ""} ${dragOver === i && dragFrom !== null && dragFrom !== i ? "drop" : ""}`}
            draggable
            onClick={() => setIdx(i)}
            onDragStart={() => setDragFrom(i)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(i);
            }}
            onDrop={() => {
              if (dragFrom !== null) move(dragFrom, i);
              setDragFrom(null);
              setDragOver(null);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDragOver(null);
            }}
            aria-label={`Slide ${i + 1}: ${s.title}`}
          >
            <span className="thumb-n">{i + 1}</span>
            <div className="thumb-inner">
              <SlideView slide={s} themeId={deck.config.themeId} aspect={deck.config.aspect} ctx={{ static: true }} />
            </div>
          </button>
        ))}
        <button className="btn btn-sm" onClick={addSlide}>
          + Add slide
        </button>
      </div>

      <div className="ed-stage">
        <div className="stage-slide">
          <SlideView slide={slide} themeId={deck.config.themeId} aspect={deck.config.aspect} ctx={ctx} />
        </div>
        <div className="save-state">Click any text on the slide to edit it. Click an image to select it.</div>
      </div>

      <div className="ed-props no-print">
        <section>
          <h4>
            Slide {safeIdx + 1} of {deck.slides.length}
          </h4>
          <div className="row">
            <button className="btn btn-sm" onClick={() => move(safeIdx, safeIdx - 1)} disabled={safeIdx === 0}>
              ↑
            </button>
            <button className="btn btn-sm" onClick={() => move(safeIdx, safeIdx + 1)} disabled={safeIdx === deck.slides.length - 1}>
              ↓
            </button>
            <button className="btn btn-sm" onClick={duplicateSlide}>
              Duplicate
            </button>
            <button className="btn btn-sm btn-danger" onClick={deleteSlide}>
              Delete
            </button>
          </div>
        </section>

        <section>
          <h4>Layout</h4>
          <div className="layout-grid">
            {ALL_LAYOUTS.map((l) => (
              <button
                key={l}
                className={`layout-btn ${slide.layout === l ? "on" : ""}`}
                onClick={() => {
                  update((d) => ({ ...d, slides: d.slides.map((s) => (s.id === slide.id ? changeLayout(s, l) : s)) }));
                  setSelImg(null);
                  enqueueMissing(id);
                }}
              >
                {LAYOUT_LABELS[l]}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h4>Regenerate with AI</h4>
          <textarea
            className="textarea"
            placeholder="Optional: e.g. make it simpler, focus on risks"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            maxLength={500}
          />
          <button className="btn btn-sm" style={{ marginTop: 8 }} disabled={!!busy} onClick={regenerateSlide}>
            {busy === "slide" ? "Regenerating…" : "Regenerate this slide"}
          </button>
        </section>

        {IMAGE_SLOTS[slide.layout] > 0 && selectedImage && (
          <section>
            <h4>Image{slide.images.length > 1 ? ` (${slide.images.findIndex((i) => i.id === selectedImage.id) + 1}/${slide.images.length})` : ""}</h4>
            <div className="field">
              <label htmlFor="ip">What should the image show?</label>
              <textarea
                id="ip"
                className="textarea"
                value={selectedImage.prompt}
                onChange={(e) => patchImage(selectedImage.id, { prompt: e.target.value })}
              />
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button
                className="btn btn-sm btn-primary"
                disabled={selectedImage.status === "loading" || selectedImage.prompt.trim().length < 3}
                onClick={() => regenerateImage(id, slide.id, selectedImage.id)}
              >
                {selectedImage.status === "loading" ? "Generating…" : selectedImage.url ? "Regenerate image" : "Generate image"}
              </button>
              <label className="btn btn-sm" style={{ cursor: "pointer" }}>
                {busy === "upload" ? "Uploading…" : "Replace…"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadImage(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            {selectedImage.error && (
              <div className="notice notice-err" style={{ marginTop: 8, fontSize: 13 }}>
                {selectedImage.error}
              </div>
            )}
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="fx">Position: horizontal</label>
              <input id="fx" className="range" type="range" min={0} max={100} value={selectedImage.focalX} onChange={(e) => patchImage(selectedImage.id, { focalX: +e.target.value })} />
              <label htmlFor="fy">Position: vertical</label>
              <input id="fy" className="range" type="range" min={0} max={100} value={selectedImage.focalY} onChange={(e) => patchImage(selectedImage.id, { focalY: +e.target.value })} />
              {["cover", "full-bleed", "section", "quote"].includes(slide.layout) && (
                <>
                  <label htmlFor="ov">Dark overlay</label>
                  <input
                    id="ov"
                    className="range"
                    type="range"
                    min={0}
                    max={90}
                    value={Math.round((selectedImage.overlay ?? THEME_LIST.find((t) => t.id === deck.config.themeId)!.overlay) * 100)}
                    onChange={(e) => patchImage(selectedImage.id, { overlay: +e.target.value / 100 })}
                  />
                </>
              )}
            </div>
          </section>
        )}

        <section>
          <h4>Speaker notes</h4>
          <textarea className="textarea" value={slide.notes ?? ""} onChange={(e) => patchSlide(slide.id, { notes: e.target.value })} />
        </section>
        <div className="save-state">
          Theme changes restyle the slides; images already generated keep their original look.
        </div>
      </div>
      {toast.node}
    </div>
  );
}
