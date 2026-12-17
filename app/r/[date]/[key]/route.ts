import { after, type NextRequest } from "next/server";
import { looksAutomated, recordEvent } from "@/lib/events";
import { LINKS } from "@/lib/links";
import { parseVersion } from "@/lib/secret";

async function handle(request: NextRequest, ctx: RouteContext<"/r/[date]/[key]">) {
  const { date: version, key } = await ctx.params;
  const link = Object.hasOwn(LINKS, key) ? LINKS[key] : undefined;
  if (!link) return new Response("Not found", { status: 404 });

  const date = parseVersion(version);
  if (date) {
    const human = !looksAutomated(request.method, request.headers.get("user-agent"));
    const test = request.nextUrl.searchParams.has("test");
    // Recorded after the redirect is sent; a failure here never blocks the visitor.
    after(() => recordEvent({ date, key, human, test }).catch((err) => console.error("record failed", err)));
  }

  return new Response(null, {
    status: 302,
    headers: { Location: link.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export const GET = handle;
export const HEAD = handle;
