"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeck } from "@/lib/client/deckStore";
import SlideView, { DIMS } from "@/components/SlideView";

function Inner() {
  const params = useSearchParams();
  const id = params.get("id");
  const router = useRouter();
  const deck = useDeck(id);
  const [i, setI] = useState(Number(params.get("i") || 0));
  const [notes, setNotes] = useState(false);
  const [size, setSize] = useState({ w: 1280, h: 720 });

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const n = deck?.slides.length ?? 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") setI((x) => Math.min(n - 1, x + 1));
      else if (e.key === "ArrowLeft" || e.key === "PageUp") setI((x) => Math.max(0, x - 1));
      else if (e.key === "Escape") {
        if (document.fullscreenElement) document.exitFullscreen();
        router.push(`/editor?id=${id}`);
      } else if (e.key === "n") setNotes((v) => !v);
      else if (e.key === "f") document.documentElement.requestFullscreen?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n, id, router]);

  if (!deck) return <div style={{ padding: 40, color: "#fff" }}>Presentation not found.</div>;
  const slide = deck.slides[Math.min(i, n - 1)];
  const d = DIMS[deck.config.aspect];
  const width = Math.min(size.w, (size.h * d.w) / d.h);

  return (
    <div className="present" onClick={() => setI((x) => Math.min(n - 1, x + 1))}>
      <SlideView key={slide.id} slide={slide} themeId={deck.config.themeId} aspect={deck.config.aspect} fixedWidth={width} ctx={{ static: true }} />
      <div className="present-bar" onClick={(e) => e.stopPropagation()}>
        <button className="btn btn-sm" onClick={() => setI((x) => Math.max(0, x - 1))}>←</button>
        <span>{Math.min(i, n - 1) + 1} / {n}</span>
        <button className="btn btn-sm" onClick={() => setI((x) => Math.min(n - 1, x + 1))}>→</button>
        <button className="btn btn-sm" onClick={() => setNotes((v) => !v)}>Notes (N)</button>
        <button className="btn btn-sm" onClick={() => document.documentElement.requestFullscreen?.()}>Fullscreen (F)</button>
        <button className="btn btn-sm" onClick={() => router.push(`/editor?id=${id}`)}>Exit (Esc)</button>
      </div>
      {notes && slide.notes && <div className="present-notes">{slide.notes}</div>}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
