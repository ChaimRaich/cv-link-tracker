import { list, put } from "@vercel/blob";

// Each event is one tiny private file whose name carries all the data, so reading the
// activity is a single listing: e/<cv date>/<link>/<time>_<h|b>_<t|r>-<random>
export type CvEvent = {
  date: string;
  key: string;
  at: Date;
  human: boolean;
  test: boolean;
};

const BOT_RE =
  /bot|crawl|spider|slurp|preview|scan|proofpoint|mimecast|barracuda|safelinks|urldefense|headless|phantom|curl|wget|python|java\/|go-http|okhttp|axios|node-fetch|undici|libwww|httpclient|facebookexternalhit|whatsapp|telegram|slack|skype|discord|monitor|lighthouse|pingdom|uptime/i;

export function looksAutomated(method: string, userAgent: string | null): boolean {
  if (method !== "GET") return true;
  if (!userAgent || userAgent.length < 20) return true;
  return BOT_RE.test(userAgent);
}

export async function recordEvent(e: Omit<CvEvent, "at">): Promise<void> {
  const time = new Date().toISOString().slice(0, 19).replace(/:/g, "-");
  const name = `e/${e.date}/${e.key}/${time}Z_${e.human ? "h" : "b"}_${e.test ? "t" : "r"}`;
  await put(name, "1", { access: "private", addRandomSuffix: true, contentType: "text/plain" });
}

export async function recordVersion(date: string): Promise<void> {
  await put(`v/${date}`, "1", { access: "private", allowOverwrite: true, contentType: "text/plain" });
}

async function listAll(prefix: string) {
  const blobs = [];
  let cursor: string | undefined;
  for (let page = 0; page < 5; page++) {
    const res = await list({ prefix, cursor, limit: 1000 });
    blobs.push(...res.blobs);
    if (!res.hasMore) break;
    cursor = res.cursor;
  }
  return blobs;
}

export type Activity = {
  events: CvEvent[];
  versions: { date: string; createdAt: Date }[];
  sourceUploadedAt: Date | null;
};

const EVENT_RE = /^e\/(\d{4}-\d{2}-\d{2})\/([^/]+)\/(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z_([hb])_([tr])/;

// One listing of the whole store, split by what each file name means.
export async function readActivity(): Promise<Activity> {
  const out: Activity = { events: [], versions: [], sourceUploadedAt: null };
  for (const b of await listAll("")) {
    if (b.pathname.startsWith("v/")) {
      out.versions.push({ date: b.pathname.slice(2), createdAt: b.uploadedAt });
    } else if (b.pathname.startsWith("source/")) {
      out.sourceUploadedAt = b.uploadedAt;
    } else {
      const m = b.pathname.match(EVENT_RE);
      if (!m) continue;
      out.events.push({
        date: m[1],
        key: m[2],
        at: new Date(`${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`),
        human: m[7] === "h",
        test: m[8] === "t",
      });
    }
  }
  out.versions.sort((a, b) => b.date.localeCompare(a.date));
  out.events.sort((a, b) => b.at.getTime() - a.at.getTime());
  return out;
}
