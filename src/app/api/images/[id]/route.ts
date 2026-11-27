import { readStored, sniffMime } from "@/lib/server/imageService";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const buf = await readStored(params.id);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": sniffMime(buf), "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
