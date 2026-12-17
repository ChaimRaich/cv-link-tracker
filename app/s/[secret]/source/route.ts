import type { NextRequest } from "next/server";
import { inspectSource } from "@/lib/pdf";
import { isOwner } from "@/lib/secret";
import { saveSource } from "@/lib/source";

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request: NextRequest, ctx: RouteContext<"/s/[secret]/source">) {
  const { secret } = await ctx.params;
  if (!isOwner(secret)) return new Response("Not found", { status: 404 });

  const back = (query: string) =>
    new Response(null, { status: 303, headers: { Location: `/s/${secret}?${query}`, "Cache-Control": "no-store" } });

  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return back("up=notpdf");
  }
  if (!(file instanceof File) || file.size === 0) return back("up=notpdf");
  if (file.size > MAX_BYTES) return back("up=big");

  const bytes = new Uint8Array(await file.arrayBuffer());
  let found;
  try {
    found = await inspectSource(bytes);
  } catch {
    return back("up=notpdf");
  }
  if (found.alreadyTracked) return back("up=tracked");
  if (found.known.length === 0) return back("up=nolinks");

  try {
    await saveSource(bytes);
  } catch (err) {
    console.error("source not saved", err);
    return back("up=fail");
  }
  return back(`up=ok&n=${found.known.length}&u=${found.unknownWeb}`);
}
