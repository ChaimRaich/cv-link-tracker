import type { CvEvent } from "./events";

// Clicks on one CV version that follow each other closely are one visit. A visit is the
// unit that gets judged: link scanners open everything at once, people do not.
export type Visit = {
  date: string;
  start: Date;
  clicks: { key: string; count: number }[];
  total: number;
  automated: boolean;
  reason: "bot" | "burst" | "sweep" | "repeat" | null;
};

const VISIT_GAP_MS = 60_000; // a longer pause starts a new visit
const BURST_MS = 2_000; // two different links this close together
const SWEEP_MS = 15_000; // three different links this close together
const REPEAT_COUNT = 3; // the same link this many times in one visit

function judge(events: CvEvent[]): Visit["reason"] {
  if (events.some((e) => !e.human)) return "bot";
  for (let i = 0; i < events.length; i++) {
    const near = new Set<string>();
    for (let j = i; j < events.length; j++) {
      const gap = events[j].at.getTime() - events[i].at.getTime();
      if (gap > SWEEP_MS) break;
      near.add(events[j].key);
      if (gap <= BURST_MS && events[j].key !== events[i].key) return "burst";
      if (near.size >= 3) return "sweep";
    }
  }
  const perLink = new Map<string, number>();
  for (const e of events) perLink.set(e.key, (perLink.get(e.key) ?? 0) + 1);
  if ([...perLink.values()].some((n) => n >= REPEAT_COUNT)) return "repeat";
  return null;
}

export function groupVisits(events: CvEvent[]): Visit[] {
  const byDate = new Map<string, CvEvent[]>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

  const visits: Visit[] = [];
  for (const [date, list] of byDate) {
    list.sort((a, b) => a.at.getTime() - b.at.getTime());
    let current: CvEvent[] = [];
    const close = () => {
      if (current.length === 0) return;
      const counts = new Map<string, number>();
      for (const e of current) counts.set(e.key, (counts.get(e.key) ?? 0) + 1);
      const reason = judge(current);
      visits.push({
        date,
        start: current[0].at,
        clicks: [...counts].map(([key, count]) => ({ key, count })),
        total: current.length,
        automated: reason !== null,
        reason,
      });
      current = [];
    };
    for (const e of list) {
      const last = current[current.length - 1];
      if (last && e.at.getTime() - last.at.getTime() > VISIT_GAP_MS) close();
      current.push(e);
    }
    close();
  }
  return visits.sort((a, b) => b.start.getTime() - a.start.getTime());
}
