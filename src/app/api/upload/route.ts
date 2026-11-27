import { errorResponse, ApiError } from "@/lib/server/openai";
import { storeUpload } from "@/lib/server/imageService";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "No file uploaded.");
    if (!file.type.startsWith("image/")) throw new ApiError(400, "Only image files are allowed.");
    const img = await storeUpload(Buffer.from(await file.arrayBuffer()));
    return Response.json(img);
  } catch (e) {
    return errorResponse(e);
  }
}
