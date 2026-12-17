import { notFound } from "next/navigation";
import { readActivity, type Activity } from "@/lib/events";
import { LINKS } from "@/lib/links";
import { isOwner, todayInIsrael } from "@/lib/secret";
import { groupVisits, type Visit } from "@/lib/visits";

const dateTime = new Intl.DateTimeFormat("he-IL", {
  timeZone: "Asia/Jerusalem",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const heDate = (iso: string) => iso.split("-").reverse().join("/");
const daysSince = (sent: string, at: Date) =>
  Math.round((Date.parse(`${todayInIsrael(at)}T00:00:00Z`) - Date.parse(`${sent}T00:00:00Z`)) / 86_400_000);
const label = (key: string) => LINKS[key]?.label ?? key;
const clicksText = (v: Visit) => v.clicks.map((c) => label(c.key) + (c.count > 1 ? ` ×${c.count}` : "")).join(", ");
const REASONS: Record<NonNullable<Visit["reason"]>, string> = {
  bot: "זוהה כתוכנה אוטומטית",
  burst: "כמה קישורים באותה שנייה",
  sweep: "שלושה קישורים בתוך שניות",
  repeat: "אותו קישור שוב ושוב",
};

export default async function StatusPage({ params, searchParams }: PageProps<"/s/[secret]">) {
  const { secret } = await params;
  // ?tests=1 shows only the clicks made with ?test, which are otherwise hidden.
  const query = await searchParams;
  const showTests = query.tests !== undefined;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const up = one(query.up);
  if (!isOwner(secret)) notFound();

  let activity: Activity = { events: [], versions: [], sourceUploadedAt: null };
  let failed = false;
  try {
    activity = await readActivity();
  } catch (err) {
    console.error("status read failed", err);
    failed = true;
  }
  const { versions, sourceUploadedAt } = activity;
  const events = activity.events.filter((e) => e.test === showTests);
  const visits = groupVisits(events);

  const dates = [...new Set([...versions.map((v) => v.date), ...events.map((e) => e.date)])].sort().reverse();
  const today = todayInIsrael();

  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-bold">מעקב קורות חיים{showTests ? " (אירועי בדיקה בלבד)" : ""}</h1>

      <form action={`/s/${secret}/cv`} method="get" className="flex flex-wrap items-end gap-3 rounded-xl border border-neutral-300 p-4 dark:border-neutral-700">
        <label className="flex flex-col gap-1 text-sm">
          תאריך שליחה
          <input
            type="date"
            name="date"
            defaultValue={today}
            required
            className="rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-base dark:border-neutral-700"
          />
        </label>
        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-base font-semibold text-white hover:bg-blue-700">
          הורדת קורות חיים לשליחה
        </button>
      </form>

      <form
        action={`/s/${secret}/source`}
        method="post"
        encType="multipart/form-data"
        className="space-y-3 rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-col gap-1 text-sm">
            קובץ קורות חיים חדש (PDF מקורי)
            <input
              type="file"
              name="file"
              accept="application/pdf,.pdf"
              required
              className="max-w-full text-base file:me-3 file:rounded-lg file:border-0 file:bg-neutral-200 file:px-3 file:py-2 dark:file:bg-neutral-800"
            />
          </label>
          <button type="submit" className="rounded-lg border border-neutral-400 px-4 py-2 text-base font-semibold hover:bg-neutral-100 dark:border-neutral-600 dark:hover:bg-neutral-900">
            החלפת קובץ המקור
          </button>
        </div>
        <p className="text-sm text-neutral-500">
          {sourceUploadedAt ? `הקובץ הנוכחי הועלה ב-${dateTime.format(sourceUploadedAt)}.` : "הקובץ הנוכחי הוא זה שהוגדר בהקמה."} קישורים
          מקורות חיים שכבר נשלחו ממשיכים לעבוד אחרי החלפה.
        </p>
        {up && (
          <p
            role="status"
            className={`rounded-lg p-3 ${up === "ok" ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"}`}
          >
            {up === "ok" &&
              `הקובץ הוחלף. זוהו ${one(query.n)} קישורים למעקב${Number(one(query.u)) > 0 ? `, ועוד ${one(query.u)} קישורים שאינם מוכרים למערכת ויישארו בלי מעקב` : ""}.`}
            {up === "notpdf" && "הקובץ לא הוחלף: זה לא קובץ PDF תקין."}
            {up === "big" && "הקובץ לא הוחלף: הוא גדול מ-4MB."}
            {up === "tracked" && "הקובץ לא הוחלף: זה קובץ שהורד מהעמוד הזה וכבר מכיל קישורי מעקב. העלה את הקובץ המקורי."}
            {up === "nolinks" && "הקובץ לא הוחלף: לא נמצא בו אף אחד מהקישורים המוכרים (LinkedIn, GitHub, Zerem24, Report Check)."}
            {up === "fail" && "הקובץ לא הוחלף: השמירה נכשלה. נסה שוב."}
          </p>
        )}
      </form>

      {failed && <p className="rounded-lg bg-red-100 p-3 text-red-900 dark:bg-red-950 dark:text-red-200">לא הצלחתי לקרוא את הפעילות כרגע. נסה לרענן.</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">לפי תאריך שליחה</h2>
        {dates.length === 0 && <p className="text-neutral-500">עדיין לא נוצרה גרסה.</p>}
        {dates.map((date) => {
          const mine = visits.filter((v) => v.date === date);
          const human = mine.filter((v) => !v.automated);
          const scans = mine.length - human.length;
          const byLink = Object.keys(LINKS)
            .map((k) => ({ k, n: human.filter((v) => v.clicks.some((c) => c.key === k)).length }))
            .filter((x) => x.n > 0);
          return (
            <div key={date} className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-lg font-semibold">{heDate(date)}</span>
                <span className={human.length ? "font-semibold text-green-700 dark:text-green-400" : "text-neutral-500"}>
                  {human.length ? `${human.length} ביקורים שעשויים להיות אנושיים` : "אין עדיין ביקורים שנראים אנושיים"}
                </span>
              </div>
              {(byLink.length > 0 || scans > 0) && (
                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                  {[...byLink.map((x) => `${label(x.k)}: ${x.n}`), ...(scans > 0 ? [`סריקות אוטומטיות: ${scans}`] : [])].join(" · ")}
                </p>
              )}
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">פעילות אחרונה</h2>
        {visits.length === 0 && <p className="text-neutral-500">אין עדיין פעילות.</p>}
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {visits.slice(0, 50).map((v, i) => (
            <li key={i} className={`flex flex-wrap justify-between gap-x-4 py-2 ${v.automated ? "text-neutral-500" : ""}`}>
              <span>
                {v.automated ? "🤖" : "👤"} {clicksText(v)}
                {v.reason ? ` (${REASONS[v.reason]})` : ""} · גרסת {heDate(v.date)}
              </span>
              <span className="text-sm">
                {dateTime.format(v.start)} · {daysSince(v.date, v.start)} ימים מהשליחה
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-neutral-500">
        נמדדות רק לחיצות על הקישורים שבתוך הקובץ (LinkedIn, GitHub, Zerem24, Report Check). לחיצות סמוכות על אותה גרסה
        נספרות כביקור אחד. ביקור מסומן כסריקה אוטומטית כשנפתחים בו כמה קישורים בבת אחת, כשאותו קישור נפתח שוב ושוב, או
        כשהתוכנה מזדהה כבוט. אי אפשר לדעת אם מישהו פתח את הקובץ בלי ללחוץ, וגם ביקור שנראה אנושי אינו הוכחה שאדם לחץ. לא
        נשמרות כתובות IP.
      </p>
    </main>
  );
}
