"use client";
import React from "react";

interface GenerationOverlayProps {
  isGenerating: boolean;
  progressStep?: string;
  progressPercent?: number;
  error?: string | null;
  onClose?: () => void;
}

const STEPS = [
  { label: "Analyze topic & outline", match: /analyz|outline|initial/i },
  { label: "Write slide content & notes", match: /writ|content|slide/i },
  { label: "Save deck & prepare visuals", match: /sav|prepar|visual|ready/i },
];

export const GenerationOverlay: React.FC<GenerationOverlayProps> = ({
  isGenerating,
  progressStep = "Generating slides with AI...",
  progressPercent,
  error,
  onClose,
}) => {
  if (!isGenerating && !error) return null;

  const activeIndex = Math.max(
    0,
    STEPS.findIndex((s) => s.match.test(progressStep)),
  );
  const pct = typeof progressPercent === "number" ? progressPercent : Math.min(92, (activeIndex + 1) * 30);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="gen-overlay-title">
      <div className="gen-card">
        {error ? (
          <div>
            <h3 id="gen-overlay-title">Generation Notice</h3>
            <div className="notice notice-err" style={{ marginTop: 14 }} role="alert">
              {error}
            </div>
            {onClose && (
              <div className="row" style={{ marginTop: 20, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-primary" onClick={onClose}>
                  Back to Form
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            <h3 id="gen-overlay-title">Building Your Deck</h3>
            <p className="step-sub" style={{ margin: "4px 0 0" }}>
              {progressStep}
            </p>
            <ul className="steps">
              {STEPS.map((s, idx) => {
                const state = idx < activeIndex ? "done" : idx === activeIndex ? "active" : "";
                return (
                  <li key={s.label} className={`step ${state}`}>
                    <span className="step-dot">{idx < activeIndex ? "✓" : ""}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{s.label}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="bar">
              <i style={{ width: `${pct}%` }} />
            </div>
            {onClose && (
              <div className="row" style={{ marginTop: 20, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerationOverlay;
