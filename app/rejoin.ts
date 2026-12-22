import { at, total } from "./course";
import { roadAccess, type Location, type LegPoint } from "./places";

export type Rejoin = {
  position: Location;
  entry: Location;
  km: number;
  leg: LegPoint[];
  distance: number | null;
};

// The smaller exit radius keeps a noisy fix from toggling the return card.
export function rejoinRoute(
  position: Location,
  accuracy: number,
  offset: number,
  mainKm: number,
  offCourse: boolean,
): Rejoin | null {
  const radius = offCourse ? 0.035 : Math.max(0.08, accuracy / 1000);
  if (offset <= radius) return null;
  const path = roadAccess(position.lat, position.lon);
  if (path.gap > 0.35) {
    // No connected road nearby. Offer an external route, never a straight-line ETA.
    return { position, entry: at(mainKm), km: mainKm, leg: [], distance: null };
  }
  return {
    position,
    entry: path.leg[0],
    km: path.km,
    leg: path.leg,
    distance: path.extra,
  };
}

export function remainingCourse(
  progress: number,
  reverse: boolean,
  finish: number,
  rejoin: Rejoin | null,
) {
  if (!rejoin) return Math.max(0, finish - progress);
  const entry = reverse ? total - rejoin.km : rejoin.km;
  return (rejoin.distance ?? 0) + Math.abs(finish - entry);
}
