import { distance, nearest, total } from "./course";
import { type Custom, type Place, imported, stops } from "./places";

export type Visit = { name: string; minutes: number };
export type Travel = {
  name: string;
  km: number;
  arrivedAt: number;
  returning?: boolean;
};
export const emptyTravel: Travel = { name: "", km: 0, arrivedAt: 0 };
export type Plan = {
  visits: Visit[];
  custom: Custom[];
  travel: Travel;
  reverse: boolean;
  progress: number;
  dayGoal: number;
  overnight?: string;
};
export function catalog(custom: Custom[]) {
  return [...stops, ...custom.map(imported)].sort((a, b) => a.km - b.km);
}
export function itinerary(r: Plan, places: Place[], now: number) {
  const along = (km: number) => (r.reverse ? total - km : km);
  const visits = r.overnight
    ? [
        ...r.visits.filter((v) => v.name !== r.overnight),
        { name: r.overnight, minutes: 0 },
      ]
    : r.visits;
  return visits
    .flatMap((visit) => {
      const stop = places.find((s) => s.name === visit.name);
      if (!stop) return [];
      const start = along(stop.km);
      if (
        stop.name !== r.overnight &&
        (start > (r.dayGoal || total) + 0.02 || start < r.progress - 0.18)
      )
        return [];
      const current = r.travel.name === stop.name ? r.travel : emptyTravel;
      const wait = current.returning
        ? 0
        : current.arrivedAt
          ? Math.max(0, visit.minutes - (now - current.arrivedAt) / 60000)
          : visit.minutes;
      const outward = current.arrivedAt
        ? 0
        : Math.max(0, stop.extra - current.km);
      const back =
        stop.name === r.overnight
          ? 0
          : current.arrivedAt
            ? current.km
            : stop.extra;
      return [{ stop, start, wait, outward, back, current }];
    })
    .sort(
      (a, b) =>
        Number(!!b.current.name) - Number(!!a.current.name) ||
        a.start - b.start,
    );
}
// A side trip leaves and returns to the same GPX access point.
// Hold main-route progress on the side street, tracking distance on that leg.
export function locate(
  r: Plan,
  lat: number,
  lon: number,
  main: { km: number; offset: number },
  now: number,
) {
  const list = itinerary(r, catalog(r.custom), now);
  let travel = emptyTravel,
    score = Infinity,
    km = main.km,
    offset = main.offset;
  let visits = r.visits;
  for (const { stop, current } of list) {
    const direct = distance(lat, lon, stop.lat, stop.lon);
    // Sparse road samples can be farther apart than the rerouting threshold.
    const { offset: near, km: pos } = nearest(lat, lon, current.km, stop.leg);
    if (
      current.arrivedAt &&
      main.offset < 0.09 &&
      (current.returning || direct > 0.11) &&
      (pos < 0.1 || Math.abs(main.km - stop.km) > 0.13)
    ) {
      visits = visits.filter((v) => v.name !== stop.name);
      continue;
    }
    if (
      direct > 0.085 &&
      (near > 0.22 || (!current.name && near + 0.022 >= main.offset))
    )
      continue;
    if (near > score || travel.arrivedAt) continue;
    score = near;
    offset = near;
    km = stop.km;
    travel = {
      name: stop.name,
      km: pos,
      returning:
        current.returning ||
        (!!current.arrivedAt && direct > 0.12 && pos < stop.extra - 0.08),
      arrivedAt: current.arrivedAt || (direct <= 0.085 ? now : 0),
    };
  }
  const value = r.reverse ? total - km : km;
  visits = visits.filter((v) => {
    const stop = list.find((i) => i.stop.name === v.name);
    return !stop || stop.start >= value - 0.18;
  });
  const pendingFinish =
    !!r.overnight ||
    list.some(
      (p) =>
        Math.abs(p.start - (r.dayGoal || total)) < 0.11 &&
        visits.some((v) => v.name === p.stop.name),
    );
  return { travel, km, offset, value, visits, pendingFinish };
}
