import { getTimes } from "suncalc";
import { at, distance, total } from "./course";
import { dayInJapan } from "./effort";
import type { Place } from "./places";

export type DayLog = {
  day: number;
  start: number;
  end: number;
  // Route position, in the direction of travel
  from: number;
  to: number;
  // GPS movement. Long gaps between fixes are left out.
  km: number;
  hours: number;
  top: number;
};
export type StopLog = {
  name: string;
  day: number;
  at: number;
  until: number;
  overnight?: boolean;
};
export type Log = {
  // False when the trip was already under way before stats were recorded
  full: boolean;
  days: DayLog[];
  stops: StopLog[];
  near: StopLog | null;
};
export const emptyLog: Log = { full: false, days: [], stops: [], near: null };

export type Fix = {
  t: number;
  day: number;
  from: number;
  to: number;
  // Zero when the movement since the last fix can't be trusted
  speed: number;
  hours: number;
  near?: string;
};
const settled = 3 * 60000;

export function record(log: Log, fix: Fix): Log {
  const { t, day, from, to, speed, hours, near } = fix;
  const past = log.days.find((d) => d.day === day) ?? {
    day,
    start: t,
    end: t,
    from,
    to,
    km: 0,
    hours: 0,
    top: 0,
  };
  const today = {
    ...past,
    end: t,
    to,
    km: past.km + speed * hours,
    hours: past.hours + (speed ? hours : 0),
    top: Math.max(past.top, speed),
  };
  const same = !!near && log.near?.name === near && log.near.day === day;
  const current = same
    ? { ...log.near!, until: t }
    : near
      ? { name: near, day, at: t, until: t }
      : null;
  return {
    ...log,
    days: [...log.days.filter((d) => d.day !== day), today],
    near: current,
    // Riding past isn't a visit. Staying a few minutes is.
    stops:
      current && current.until - current.at >= settled
        ? [
            ...log.stops.filter(
              (s) => s.name !== current.name || s.at !== current.at,
            ),
            current,
          ]
        : log.stops,
  };
}

// Places sit close together in towns. Stay with the current one while in range,
// then prefer a bookmarked place over whichever pin happens to be nearest.
export function closest(
  lat: number,
  lon: number,
  places: Place[],
  saved: string[] = [],
  current = "",
) {
  const near = places
    .map((p) => ({ name: p.name, gap: distance(lat, lon, p.lat, p.lon) }))
    .filter((p) => p.gap < 0.15)
    .sort((a, b) => a.gap - b.gap);
  return (
    near.find((p) => p.name === current) ??
    near.find((p) => saved.includes(p.name)) ??
    near.find((p) => p.gap < 0.08)
  )?.name;
}

export function sleep(log: Log, name: string, day: number, t: number): Log {
  return {
    ...log,
    near: null,
    stops: [
      ...log.stops.filter((s) => s.name !== name || s.day !== day),
      { name, day, at: t, until: t, overnight: true },
    ],
  };
}

export type Finished = {
  log: Log;
  day: number;
  last: number;
  calories: number;
  reverse: boolean;
};
export function summarize(r: Finished) {
  const { days, stops, full } = r.log;
  const hours = days.reduce((sum, d) => sum + d.hours, 0);
  const km = days.reduce((sum, d) => sum + d.km, 0);
  const end = at(r.reverse ? 0 : total);
  const sunset = getTimes(
    new Date(r.last),
    end.lat,
    end.lon,
    0,
    540,
  ).sunset!.getTime();
  const margin = Math.round((sunset - r.last) / 60000);
  const visited = Array.from(new Set(stops.map((s) => s.name)));
  return {
    // Only a trip recorded from the start knows when it began
    began: full && days[0] ? days[0].start : 0,
    since: full || !days[0] ? 0 : days[0].from,
    recorded: hours > 0,
    days,
    dayCount: r.day,
    // Someone can rest a day between two riding days
    span:
      full && days[0] ? dayInJapan(r.last) - dayInJapan(days[0].start) + 1 : 0,
    hours,
    average: hours ? km / hours : 0,
    top: Math.max(0, ...days.map((d) => d.top)),
    calories: Math.round(r.calories),
    visited,
    overnight: stops.filter((s) => s.overnight).map((s) => s.name),
    finish: r.last,
    sunset,
    margin,
    title:
      margin < 0
        ? "Night rider"
        : margin <= 60
          ? "Sunset chaser"
          : visited.length >= 5
            ? "Island hopper"
            : r.day > 1
              ? "Slow traveler"
              : "One-day finisher",
  };
}
export type Summary = ReturnType<typeof summarize>;
