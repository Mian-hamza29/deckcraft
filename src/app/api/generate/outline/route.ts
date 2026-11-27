import { chatJSON, errorResponse, ApiError } from "@/lib/server/openai";
import { OUTLINE_SYSTEM, outlineUser } from "@/lib/server/prompts";
import { ConfigSchema, OutlineSchema } from "@/lib/server/schemas";
import { ALL_LAYOUTS } from "@/lib/types";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const body = ConfigSchema.safeParse(await req.json());
    if (!body.success) throw new ApiError(400, body.error.issues[0]?.message ?? "Invalid request.");
    const c = body.data;
    const raw = await chatJSON(OUTLINE_SYSTEM, outlineUser(c));
    const parsed = OutlineSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(502, "The AI outline was not in the expected format. Please try again.");
    let items = parsed.data.items;
    // Enforce the requested count without inventing content.
    if (items.length > c.slideCount) items = [...items.slice(0, c.slideCount - 1), items[items.length - 1]];
    if (items.length < 3) throw new ApiError(502, "The AI returned too few slides. Please try again.");
    items = items.map((it) => ({ ...it, layout: ALL_LAYOUTS.includes(it.layout) ? it.layout : "image-text" }));
    return Response.json({ outline: { analysis: parsed.data.analysis, items } });
  } catch (e) {
    return errorResponse(e);
  }
}
