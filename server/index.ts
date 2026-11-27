
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "DeckCraft backend is running!",
  });
});

// Gemini presentation generation endpoint
app.post("/api/generate-deck", async (req, res) => {
  try {
    const {
      topic,
      slideCount = 8,
      description = "",
      purpose = "Professional",
      audience = "General",
      language = "English",
    } = req.body;

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({
        error: "Please enter a presentation topic.",
      });
    }

    const count = Math.min(
      30,
      Math.max(1, Math.floor(Number(slideCount) || 8))
    );

    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is missing.",
      });
    }

    const prompt = `
You are an expert presentation designer.

Create a professional presentation.

Topic: ${topic}
Description: ${description}
Purpose: ${purpose}
Audience: ${audience}
Language: ${language}
Required slides: EXACTLY ${count}

Requirements:
- Create exactly ${count} slides.
- Make every slide relevant to the topic.
- Give every slide a unique title.
- Include a useful subtitle.
- Include 4 to 5 informative bullet points.
- Avoid repetitive content.
- Start with an introduction.
- End with a conclusion.
- Write a detailed imagePrompt for each slide.
- Image prompts must describe visuals relevant to that slide.
- Never invent statistics or facts.

Return JSON only:

{
  "title": "Presentation Title",
  "slides": [
    {
      "id": "slide-1",
      "layout": "cover",
      "title": "Introduction",
      "subtitle": "Introduction to the topic",
      "bullets": [
        "Point one",
        "Point two",
        "Point three",
        "Point four"
      ],
      "imagePrompt": "Detailed image description"
    }
  ]
}
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
            maxOutputTokens: 12000,
          },
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data);

      return res.status(response.status).json({
        error: data?.error?.message || "Gemini generation failed.",
      });
    }

    const text = data?.candidates?.[0]?.content?.parts
      ?.map((part: any) => part.text || "")
      .join("");

    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }

    const result = JSON.parse(text);

    if (
      !Array.isArray(result.slides) ||
      result.slides.length !== count
    ) {
      throw new Error("Incorrect slide count returned by Gemini.");
    }

    return res.json(result);

  } catch (error: any) {
    console.error("Generation error:", error);

    return res.status(500).json({
      error: error.message || "Presentation generation failed.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
