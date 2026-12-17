import { get, put } from "@vercel/blob";

export const SOURCE_PATH = "source/current.pdf";

// The uploaded CV, or null when none has been uploaded yet.
export async function loadSource(): Promise<Uint8Array | null> {
  const res = await get(SOURCE_PATH, { access: "private", useCache: false });
  if (res && res.statusCode === 200) return new Uint8Array(await new Response(res.stream).arrayBuffer());
  return null;
}

export async function saveSource(bytes: Uint8Array): Promise<void> {
  await put(SOURCE_PATH, Buffer.from(bytes), {
    access: "private",
    allowOverwrite: true,
    contentType: "application/pdf",
  });
}
