import { NextResponse } from "next/server";
import { readStored, sniffMime } from "@/lib/server/imageService";

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=1200&q=80";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const buf = await readStored(id);
    
    // Agar Vercel serverless par file missing ho, to direct Unsplash par redirect karein
    if (!buf) {
      return NextResponse.redirect(FALLBACK_IMAGE);
    }
    
    const mime = sniffMime(buf);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.redirect(FALLBACK_IMAGE);
  }
}