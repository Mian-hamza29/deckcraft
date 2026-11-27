"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useDeckList, removeDeck } from "@/lib/client/deckStore";
import SlideView from "./SlideView";

export default function RecentDecks() {
  const decks = useDeckList();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || decks.length === 0) return null;
  return (
    <section className="recent">
      <h2 className="serif">Your presentations</h2>
      <div className="deck-grid">
        {decks.map((d) => (
          <div key={d.id} className="deck-card">
            <Link href={`/editor?id=${d.id}`} style={{ textDecoration: "none", color: "inherit" }}>
              <SlideView slide={d.slides[0]} themeId={d.config.themeId} aspect={d.config.aspect} ctx={{ static: true }} />
              <div style={{ fontWeight: 600, marginTop: 10 }}>{d.title}</div>
              <div className="deck-meta">
                {d.slides.length} slides · edited {new Date(d.updatedAt).toLocaleDateString()}
              </div>
            </Link>
            <div className="row">
              <Link className="btn btn-sm" href={`/editor?id=${d.id}`}>
                Open
              </Link>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => {
                  if (confirm(`Delete “${d.title}”? This cannot be undone.`)) removeDeck(d.id);
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
