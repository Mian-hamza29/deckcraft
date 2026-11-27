"use client";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useDeck } from "@/lib/client/deckStore";
import SlideView, { DIMS } from "@/components/SlideView";

function Inner() {
  const id = useSearchParams().get("id");
  const deck = useDeck(id);

  useEffect(() => {
    if (!deck) return;
    const d = DIMS[deck.config.aspect];
    const style = document.createElement("style");
    style.textContent = `@page { size: ${d.w}px ${d.h}px; margin: 0 }`;
    document.head.appendChild(style);
    const imgs = Array.from(document.images);
    // Wait for every image so the PDF is complete, then open the print dialog.
    const t = setTimeout(() => window.print(), 600);
    Promise.all(
      imgs.map((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = im.onerror = () => r(null); }))),
    ).then(() => {
      clearTimeout(t);
      setTimeout(() => window.print(), 300);
    });
    return () => style.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!deck]);

  if (!deck) return <div style={{ padding: 40 }}>Presentation not found.</div>;
  const d = DIMS[deck.config.aspect];
  return (
    <div>
      <div className="no-print" style={{ padding: 16, background: "#FAF7F2" }}>
        In the print dialog choose <b>Save as PDF</b>, set margins to <b>None</b> and enable <b>Background graphics</b>.
      </div>
      {deck.slides.map((s) => (
        <div key={s.id} className="print-page" style={{ width: d.w, height: d.h, overflow: "hidden" }}>
          <SlideView slide={s} themeId={deck.config.themeId} aspect={deck.config.aspect} fixedWidth={d.w} ctx={{ static: true }} />
        </div>
      ))}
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
