# DeckCraft.ai

Enter a topic → get a designed presentation with an AI-generated image for each slide. Free to use: **there are no credits, limits, or paywalls in this codebase.**

## Run it
```bash
npm install
cp .env.example .env.local   # add your OPENAI_API_KEY
npm run dev                  # http://localhost:3000
```

## How generation works (all real steps, nothing simulated)
1. `POST /api/generate/outline` – analyzes the topic/audience/purpose and writes a topic-specific story outline (layout + image idea per slide).
2. `POST /api/generate/slides` – writes concise content for each slide (validated with zod).
3. `src/lib/layouts.ts` – layout engine: checks each layout has the content it needs, pins cover/conclusion, avoids repeated neighbouring layouts.
4. `POST /api/generate/image` – generates one image per slide from that slide's own image prompt, styled by the chosen theme. Images are cached by hash (no duplicate generations). Queue runs 3 at a time (`src/lib/client/imageQueue.ts`).
5. Editor: edit text in place, change layout/theme/aspect, replace or reposition images, add/delete/duplicate/reorder (drag) slides, regenerate a single slide or image, present mode, PDF (print dialog) and PPTX export.

## Swapping providers
- Text: `src/lib/server/openai.ts` (`chatJSON`).
- Images: `src/lib/server/imageService.ts` (`generateImage`, `readStored`, `writeStored`). Replace these to use another image API or S3 storage.

## Notes
- Decks are stored in the browser (localStorage); images are stored on the server in `.data/images`. For multi-user hosting, add auth + a database and move image storage to object storage.
- Statistics/charts are only produced when the model is confident; each carries a `sourceNote`. Verify figures before presenting.
- App UI uses the locked DeckCraft palette; presentation themes are independent (`src/lib/themes.ts`).
