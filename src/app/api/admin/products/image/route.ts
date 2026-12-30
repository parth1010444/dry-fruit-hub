import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";

export const runtime = "nodejs";

const maxUploadBytes = 4 * 1024 * 1024;
const imageTypes = {
  "image/jpeg": { extension: "jpg", signature: [0xff, 0xd8, 0xff] },
  "image/png": { extension: "png", signature: [0x89, 0x50, 0x4e, 0x47] },
  "image/webp": { extension: "webp", signature: [0x52, 0x49, 0x46, 0x46] },
} as const;

export async function POST(request: NextRequest) {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("image");
  } catch {
    return NextResponse.json({ error: "Could not read the uploaded image." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Choose a product photo to upload." }, { status: 400 });
  if (file.size > maxUploadBytes) return NextResponse.json({ error: "Product photos must be 4 MB or smaller." }, { status: 413 });

  const imageType = imageTypes[file.type as keyof typeof imageTypes];
  if (!imageType) return NextResponse.json({ error: "Use a JPEG, PNG, or WebP product photo." }, { status: 400 });
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!imageType.signature.every((byte, index) => bytes[index] === byte) || (file.type === "image/webp" && String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP")) {
    return NextResponse.json({ error: "The selected file does not match its image type." }, { status: 400 });
  }

  try {
    const blob = await put(`products/${crypto.randomUUID()}.${imageType.extension}`, file, {
      access: "public",
      contentType: file.type,
      addRandomSuffix: true,
    });
    return NextResponse.json({ url: blob.url }, { status: 201 });
  } catch (error) {
    console.error("Product photo upload failed", error);
    return NextResponse.json({ error: "Photo upload is unavailable. Connect a Vercel Blob store to this project and try again." }, { status: 503 });
  }
}
