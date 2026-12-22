import type { Visit } from "./itinerary";

// Original combinations based on Visit Shimanami's one- and two-day Blue Line
// guides. Visit times are editable planning allowances.
type Idea = {
  title: string;
  short: [string, number][];
  long: [string, number][];
};
export const ideas: Idea[] = [
  {
    title: "Blue Line highlights",
    short: [
      ["Tachibana Coast", 10],
      ["Shiomachi Shopping Street", 30],
      ["Hakata Beach", 15],
    ],
    long: [
      ["Tachibana Coast", 15],
      ["Innoshima Shimanami Beach", 15],
      ["Shiomachi Shopping Street", 45],
      ["Setoda Sunset Beach", 20],
      ["Hakata Beach", 20],
      ["Yoshiumi Iki Iki Kan", 45],
    ],
  },
  {
    title: "Island food tour",
    short: [
      ["Hassaku Kobo Matsuura", 15],
      ["Shiomachi Shopping Street", 30],
      ["Hakata Beach", 15],
    ],
    long: [
      ["Willows Nursery", 30],
      ["Hassaku Kobo Matsuura", 15],
      ["Shiomachi Shopping Street", 45],
      ["Hakata Beach", 15],
      ["Noshima Suigun", 45],
      ["Coriolis Coffee", 20],
    ],
  },
  {
    title: "Coastal views",
    short: [
      ["Innoshima Shimanami Beach", 10],
      ["Setoda Sunset Beach", 15],
      ["Omishima Bridge", 10],
      ["Miyakubo Port", 10],
    ],
    long: [
      ["Tachibana Coast", 10],
      ["Ikuchi Bridge", 10],
      ["Setoda Sunset Beach", 30],
      ["Omishima Bridge", 10],
      ["Hakata Beach", 15],
      ["Mt. Kiro Observatory", 60],
    ],
  },
  {
    title: "Art & history",
    short: [
      ["Kosanji Temple", 45],
      ["Miyakubo Port", 10],
    ],
    long: [
      ["HAKKO Park", 30],
      ["Hill of Hope", 60],
      ["Setoda Port", 15],
      ["Murakami Kaizoku Museum", 60],
      ["Yoshiumi Rose Park", 20],
    ],
  },
];
export function combineVisits(
  existing: Visit[],
  idea: Idea | undefined,
  two: boolean,
  overnight: string,
) {
  const combined = existing.filter((v) => v.name !== overnight);
  for (const [name, minutes] of (two ? idea?.long : idea?.short) ?? []) {
    if (name !== overnight && !combined.some((v) => v.name === name))
      combined.push({ name, minutes });
  }
  return combined;
}
