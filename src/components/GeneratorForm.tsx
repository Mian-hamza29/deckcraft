"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { THEME_LIST } from "@/lib/themes";
import type { AspectRatio, DeckConfig, ThemeId } from "@/lib/types";
import { generateDeck, type Progress } from "@/lib/client/generate";
import GenerationOverlay from "./GenerationOverlay";

const EXAMPLES = [
  "Artificial Intelligence in Healthcare",
  "Climate Change & Renewable Energy",
  "Digital Marketing Strategy",
  "History of Pakistan",
  "Space Exploration",
  "E-Commerce Growth Strategy",
  "Cybersecurity Trends",
  "Smart Home & IoT Devices",
];
const AUDIENCES = ["General audience", "Students", "Business professionals", "Executives", "Investors", "Technical experts"];
const PURPOSES = ["Inform", "Educate", "Persuade", "Pitch", "Report", "Inspire"];
const LANGUAGES = ["English", "Urdu", "Arabic", "Spanish", "French", "German"];

export default function GeneratorForm() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState(AUDIENCES[0]);
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [slideCount, setSlideCount] = useState(8);
  const [language, setLanguage] = useState("English");
  const [themeId, setThemeId] = useState<ThemeId>("professional");
  const [aspect, setAspect] = useState<AspectRatio>("16:9");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Auto-redirect to Editor view as soon as generation completes
  useEffect(() => {
    if (progress?.done && progress?.deckId) {
      router.push(`/editor?id=${progress.deckId}`);
    }
  }, [progress, router]);

  const busy = !!progress && !error;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (topic.trim().length < 2) {
      setError("Enter a topic to get started.");
      return;
    }
    setError(null);
    const config: DeckConfig = {
      topic: topic.trim(),
      description: description.trim() || undefined,
      audience,
      purpose,
      slideCount,
      language,
      themeId,
      aspect,
    };
    abort.current = new AbortController();
    setProgress({ current: 10, done: false, step: "Initializing generation..." });

    try {
      await generateDeck(config, setProgress, abort.current.signal);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setProgress(null);
        return;
      }
      setError((err as Error).message || "Generation failed. Please try again.");
    }
  }

  return (
    <>
      <form className="panel" onSubmit={submit}>
        <div className="field">
          <label htmlFor="topic">Topic</label>
          <input
            id="topic"
            className="input input-lg"
            placeholder="e.g. Artificial Intelligence in Healthcare"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={300}
            autoFocus
          />
          <div className="suggestions">
            {EXAMPLES.map((x) => (
              <button type="button" key={x} className="chip" onClick={() => setTopic(x)}>
                {x}
              </button>
            ))}
          </div>
        </div>

        <div className="field" style={{ marginTop: 18 }}>
          <label htmlFor="desc">Details (optional)</label>
          <textarea
            id="desc"
            className="textarea"
            placeholder="Anything the AI should focus on, include or avoid"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
          />
        </div>

        <div className="grid3" style={{ marginTop: 18 }}>
          <div className="field">
            <label htmlFor="aud">Audience</label>
            <select id="aud" className="select" value={audience} onChange={(e) => setAudience(e.target.value)}>
              {AUDIENCES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pur">Purpose</label>
            <select id="pur" className="select" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
              {PURPOSES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="lang">Language</label>
            <select id="lang" className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid2" style={{ marginTop: 18 }}>
          <div className="field">
            <label htmlFor="count">Slides: {slideCount}</label>
            <input
              id="count"
              className="range"
              type="range"
              min={5}
              max={15}
              value={slideCount}
              onChange={(e) => setSlideCount(+e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="asp">Aspect ratio</label>
            <select id="asp" className="select" value={aspect} onChange={(e) => setAspect(e.target.value as AspectRatio)}>
              <option value="16:9">16:9 (widescreen)</option>
              <option value="4:3">4:3 (classic)</option>
              <option value="1:1">1:1 (square)</option>
            </select>
          </div>
        </div>

        <div className="field" style={{ marginTop: 20 }}>
          <label>Presentation style</label>
          <div className="theme-grid" role="radiogroup" aria-label="Presentation style">
            {THEME_LIST.map((t) => (
              <button
                type="button"
                key={t.id}
                role="radio"
                aria-checked={themeId === t.id}
                className={`theme-card ${themeId === t.id ? "on" : ""}`}
                onClick={() => setThemeId(t.id)}
              >
                <div className="theme-swatch">
                  <i style={{ background: t.bg }} />
                  <i style={{ background: t.accent }} />
                  <i style={{ background: t.accent2 }} />
                  <i style={{ background: t.darkBg }} />
                </div>
                <div className="theme-name">{t.name}</div>
                <div className="theme-desc">{t.description}</div>
              </button>
            ))}
          </div>
        </div>

        {error && !progress && (
          <div className="notice notice-err" style={{ marginTop: 18 }} role="alert">
            {error}
          </div>
        )}

        <div className="row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
          <button
            className="btn btn-primary"
            type="submit"
            disabled={busy}
            style={{ padding: "14px 28px", fontSize: 16 }}
          >
            Generate Presentation
          </button>
        </div>
      </form>

      {progress && (
        <GenerationOverlay
          isGenerating={!progress.done}
          progressStep={progress.step}
          progressPercent={progress.current}
          error={error}
          onClose={() => {
            abort.current?.abort();
            setProgress(null);
            setError(null);
          }}
        />
      )}
    </>
  );
}