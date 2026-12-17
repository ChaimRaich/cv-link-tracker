import type { NextRequest } from "next/server";
import { recordVersion } from "@/lib/events";
import { buildTrackedPdf } from "@/lib/pdf";
import { loadSource } from "@/lib/source";
import { isDate, isOwner, tagFor, todayInIsrael } from "@/lib/secret";

export async function GET(request: NextRequest, ctx: RouteContext<"/s/[secret]/cv">) {
  const { secret } = await ctx.params;
  if (!isOwner(secret)) return new Response("Not found", { status: 404 });

  const date = request.nextUrl.searchParams.get("date") || todayInIsrael();
  if (!isDate(date)) return new Response("Bad date", { status: 400 });

  const base = (process.env.PUBLIC_BASE_URL || request.nextUrl.origin).replace(/\/+$/, "");
  const source = await loadSource();
  if (!source) return new Response("Upload a CV file on the status page first.", { status: 409 });
  const bytes = await buildTrackedPdf(source, (key) => `${base}/r/${date}-${tagFor(date)}/${key}`);

  await recordVersion(date).catch((err) => console.error("version not recorded", err));

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Chaim_Reich.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
