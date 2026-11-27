import { readFileSync } from "fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1)]; })
);

const KEY = env.GEMINI_API_KEY;

// Flash models likely to work
const CANDIDATES = [
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-3-flash-preview",
  "gemini-2.5-flash-lite",
];

for (const m of CANDIDATES) {
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Return JSON {"ok":true}' }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: 20 },
        }),
      }
    );
    const j = await r.json();
    const text = j?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const errMsg = j?.error?.message || "";
    if (r.status === 200 && text) {
      console.log(`✅ ${m}: ${text.trim()}`);
    } else {
      console.log(`❌ ${m}: HTTP=${r.status} ${errMsg.slice(0, 80)}`);
    }
  } catch (e) {
    console.log(`❌ ${m}: ERROR ${e.message}`);
  }
}
