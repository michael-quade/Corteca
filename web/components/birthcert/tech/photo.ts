"use client";

// Equipment photos: the camera (or file picker), shrunk in the browser to ~150 KB JPEG
// (prototype app.js compressImage).

export function pickPhoto(): Promise<File | null> {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.setAttribute("capture", "environment");
    inp.onchange = () => resolve(inp.files?.[0] ?? null);
    inp.click();
  });
}

export async function compressImage(file: File, max = 1600): Promise<Blob> {
  let src: ImageBitmap | HTMLImageElement;
  try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch {
    src = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * k);
  c.height = Math.round(src.height * k);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  let q = 0.8;
  let blob: Blob | null = null;
  do {
    blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    q -= 0.1;
  } while (blob && blob.size > 200_000 && q > 0.35);
  if (!blob) throw new Error("Couldn't read that photo.");
  return blob;
}
