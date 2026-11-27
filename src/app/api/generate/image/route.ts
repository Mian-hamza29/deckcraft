import { z } from "zod";
import { errorResponse, ApiError } from "@/lib/server/openai";
import { generateImage } from "@/lib/server/imageService";

export const maxDuration = 120;

const Body = z.object({
  prompt: z.string().min(3).max(1000),
  themeStyle: z.string().max(500).default(""),
  aspect: z.enum(["16:9", "4:3", "1:1"]).default("16:9"),
  nonce: z.string().max(40).optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Invalid image request.");
    const img = await generateImage(parsed.data);
    return Response.json(img);
  } catch (e) {
    return errorResponse(e);
  }
}
