import { notFound } from "next/navigation";
import { readActivity, type Activity } from "@/lib/events";
import { LINKS } from "@/lib/links";
import { isOwner, todayInIsrael } from "@/lib/secret";
import { groupVisits, type Visit } from "@/lib/visits";

const TZ = "Asia/Jerusalem";
const timeOnly = new Intl.DateTimeFormat("he-IL", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat("he-IL", { timeZone: TZ, weekday: "long" });
const heDate = (iso: string) => iso.split("-").reverse().join("/");
const shortDate = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const daysSince = (sent: string, at: Date) =>
  Math.round((Date.parse(`${todayInIsrael(at)}T00:00:00Z`) - Date.parse(`${sent}T00:00:00Z`)) / 86_400_000);
const afterSending = (days: number) =>
  days < 0 ? "לפני תאריך השליחה" : days === 0 ? "ביום השליחה" : days === 1 ? "יום אחרי השליחה" : days === 2 ? "יומיים אחרי השליחה" : `${days} ימים אחרי השליחה`;
const label = (key: string) => LINKS[key]?.label ?? key;
const REASONS: Record<NonNullable<Visit["reason"]>, string> = {
  bot: "זוהה כתוכנה אוטומטית",
  burst: "כמה קישורים באותה שנייה",
  sweep: "שלושה קישורים בתוך שניות",
  repeat: "אותו קישור שוב ושוב",
};

function Links({ visit }: { visit: Visit }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {visit.clicks.map((c) => (
        <span key={c.key} dir="ltr" className="rounded-md border border-line bg-paper px-2 py-0.5 text-sm font-medium text-ink">
          {label(c.key)}
          {c.count > 1 ? ` ×${c.count}` : ""}
        </span>
      ))}
    </span>
  );
}

// Visits listed under the day they happened, newest day first.
function VisitDays({ visits, showReason }: { visits: Visit[]; showReason?: boolean }) {
  const days = new Map<string, Visit[]>();
  for (const v of visits) {
    const day = todayInIsrael(v.start);
    days.set(day, [...(days.get(day) ?? []), v]);
  }
  return (
    <div className="space-y-5">
      {[...days].map(([day, list]) => (
        <div key={day}>
          <h3 className="mb-1 text-sm font-semibold text-muted">{weekday.format(list[0].start)}, {shortDate(day)}</h3>
          <ul className="divide-y divide-line border-y border-line">
            {list.map((v, i) => (
              <li key={i} className="grid grid-cols-[3.25rem_1fr] items-baseline gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[3.25rem_1fr_auto]">
                <time className="font-semibold tabular-nums">{timeOnly.format(v.start)}</time>
                <Links visit={v} />
                <span className="col-start-2 text-sm text-muted sm:col-start-3">
                  {showReason && v.reason ? `${REASONS[v.reason]}, ` : ""}
                  גרסת {shortDate(v.date)}, {afterSending(daysSince(v.date, v.start))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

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

  const human = visits.filter((v) => !v.automated);
  const scans = visits.filter((v) => v.automated);
  const latest = human[0];
  const field = "h-11 rounded-lg border border-line bg-paper px-3 text-base";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <p className="text-sm font-semibold text-muted">מעקב קורות חיים{showTests ? " (לחיצות בדיקה בלבד)" : ""}</p>

      <header className="mt-2">
        {latest ? (
          <>
            <h1 className="text-balance text-2xl font-bold leading-snug sm:text-3xl">
              הביקור האחרון שנראה אנושי היה ב־{shortDate(todayInIsrael(latest.start))} בשעה {timeOnly.format(latest.start)}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-muted">
              <Links visit={latest} />
              <span>
                גרסת {shortDate(latest.date)}, {afterSending(daysSince(latest.date, latest.start))}
              </span>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold leading-snug sm:text-3xl">עדיין אין ביקור שנראה אנושי</h1>
            <p className="mt-2 text-muted">כשמישהו ילחץ על קישור בקורות החיים, זה יופיע כאן.</p>
          </>
        )}
      </header>

      {failed && (
        <p role="alert" className="mt-6 rounded-lg bg-warn-wash p-3 text-warn">
          הפעילות לא נטענה. רענן את העמוד כדי לנסות שוב.
        </p>
      )}

      <section className="mt-8 rounded-xl border border-line bg-paper p-4 sm:p-5">
        <form action={`/s/${secret}/cv`} method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium">
            תאריך שליחה
            <input type="date" name="date" defaultValue={today} required className={field} />
          </label>
          <button type="submit" className="h-11 rounded-lg bg-action px-5 text-base font-semibold text-white hover:bg-action-strong dark:text-desk">
            הורדת קורות חיים
          </button>
          <p className="basis-full text-sm text-muted">אותו קובץ מתאים לכל מי שתשלח אליו באותו יום.</p>
        </form>

        <details open={Boolean(up) || !sourceUploadedAt} className="mt-4 border-t border-line pt-3">
          <summary className="text-sm font-medium text-action">החלפת קובץ קורות החיים</summary>
          <form action={`/s/${secret}/source`} method="post" encType="multipart/form-data" className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="file"
              name="file"
              accept="application/pdf,.pdf"
              required
              aria-label="קובץ PDF מקורי"
              className="min-w-0 max-w-full text-sm file:me-3 file:h-11 file:rounded-lg file:border file:border-solid file:border-line file:bg-desk file:px-3 file:font-medium file:text-ink"
            />
            <button type="submit" className="h-11 rounded-lg border border-action px-4 text-base font-semibold text-action hover:bg-desk">
              החלפת הקובץ
            </button>
          </form>
          <p className="mt-2 text-sm text-muted">
            {sourceUploadedAt ? `הקובץ הנוכחי הועלה ב־${heDate(todayInIsrael(sourceUploadedAt))} בשעה ${timeOnly.format(sourceUploadedAt)}.` : "עדיין לא הועלה קובץ."} מעלים את ה־PDF המקורי, לא קובץ
            שהורד מכאן. קישורים בקורות חיים שכבר נשלחו ממשיכים לעבוד.
          </p>
          {up && (
            <p role="status" className={`mt-3 rounded-lg p-3 ${up === "ok" ? "bg-human-wash text-human" : "bg-warn-wash text-warn"}`}>
              {up === "ok" &&
                `הקובץ הוחלף. זוהו ${one(query.n)} קישורים למעקב${Number(one(query.u)) > 0 ? `, ועוד ${one(query.u)} קישורים שאינם מוכרים ויישארו בלי מעקב` : ""}.`}
              {up === "notpdf" && "הקובץ לא הוחלף: זה לא קובץ PDF תקין."}
              {up === "big" && "הקובץ לא הוחלף: הוא גדול מ־4MB."}
              {up === "tracked" && "הקובץ לא הוחלף: זה קובץ שהורד מכאן וכבר מכיל קישורי מעקב. העלה את הקובץ המקורי."}
              {up === "nolinks" && "הקובץ לא הוחלף: לא נמצא בו אף אחד מהקישורים המוכרים (LinkedIn, GitHub, Zerem24, Report Check)."}
              {up === "fail" && "הקובץ לא הוחלף: השמירה נכשלה. נסה שוב."}
            </p>
          )}
        </details>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">לפי תאריך שליחה</h2>
        {dates.length === 0 ? (
          <p className="mt-2 text-muted">עדיין לא הורדת קורות חיים. ההורדה הראשונה תופיע כאן.</p>
        ) : (
          <div className="mt-3 overflow-hidden rounded-xl border border-line bg-paper">
            <table className="w-full text-start">
              <thead className="text-sm text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">נשלח ב־</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">נראים אנושיים</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">סריקות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {dates.map((date) => {
                  const h = human.filter((v) => v.date === date).length;
                  const a = scans.filter((v) => v.date === date).length;
                  return (
                    <tr key={date}>
                      <th scope="row" className="px-4 py-3 text-start font-semibold">{heDate(date)}</th>
                      <td className={`px-4 py-3 ${h ? "text-lg font-bold text-human" : "text-muted"}`}>{h}</td>
                      <td className="px-4 py-3 text-muted">{a}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">ביקורים שנראים אנושיים</h2>
        {human.length === 0 ? (
          <p className="mt-2 text-muted">אין עדיין.</p>
        ) : (
          <div className="mt-3">
            <VisitDays visits={human.slice(0, 50)} />
          </div>
        )}
      </section>

      {scans.length > 0 && (
        <details className="mt-8">
          <summary className="font-semibold">{scans.length} סריקות אוטומטיות</summary>
          <div className="mt-3">
            <VisitDays visits={scans.slice(0, 50)} showReason />
          </div>
        </details>
      )}

      <details className="mt-6">
        <summary className="font-semibold">איך זה נספר</summary>
        <div className="mt-2 max-w-prose space-y-2 text-muted">
          <p>נמדדות רק לחיצות על הקישורים שבתוך הקובץ. מי שפתח את קורות החיים ולא לחץ על קישור לא יופיע כאן.</p>
          <p>לחיצות על אותה גרסה בהפרש של פחות מדקה נספרות כביקור אחד.</p>
          <p>
            ביקור נחשב סריקה אוטומטית כשנפתחים בו כמה קישורים בבת אחת, כשאותו קישור נפתח שוב ושוב, או כשהתוכנה מזדהה כבוט.
            מערכות דואר ואבטחה סורקות קישורים בעצמן, ולכן גם ביקור שנראה אנושי אינו הוכחה שאדם לחץ.
          </p>
          <p>לא נשמרות כתובות IP או פרטים על המכשיר.</p>
        </div>
      </details>
    </main>
  );
}
