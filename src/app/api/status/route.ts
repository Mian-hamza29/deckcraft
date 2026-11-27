import { hasImageKey, hasKey, IMAGE_MODEL, TEXT_MODEL } from "@/lib/server/openai";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    textReady: hasKey(),
    imageReady: hasImageKey(),
    textModel: TEXT_MODEL,
    imageModel: IMAGE_MODEL,
  });
}
