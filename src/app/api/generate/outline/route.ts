import { chatJSON, streamJSON, errorResponse, ApiError } from "@/lib/server/openai";
import { OUTLINE_SYSTEM, outlineUser } from "@/lib/server/prompts";
import { ConfigSchema, OutlineSchema } from "@/lib/server/schemas";
import { ALL_LAYOUTS } from "@/lib/types";

export const runtime = "edge";

export async function POST(req: Request) {
  let bodyJson: unknown;
  try {
    bodyJson = await req.json();
  } catch {
    return errorResponse(new ApiError(400, "Invalid JSON body."));
  }

  const body = ConfigSchema.safeParse(bodyJson);
  if (!body.success) return errorResponse(new ApiError(400, body.error.issues[0]?.message ?? "Invalid request."));
  const c = body.data;

  return streamJSON(async () => {
    const raw = await chatJSON(OUTLINE_SYSTEM, outlineUser(c));
    const parsed = OutlineSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(502, "The AI outline was not in the expected format. Please try again.");
    let items = parsed.data.items;
    if (items.length > c.slideCount) items = [...items.slice(0, c.slideCount - 1), items[items.length - 1]];
    if (items.length < 3) throw new ApiError(502, "The AI returned too few slides. Please try again.");
    items = items.map((it) => ({ ...it, layout: ALL_LAYOUTS.includes(it.layout) ? it.layout : "image-text" }));
    return { outline: { analysis: parsed.data.analysis, items } };
  });
}
