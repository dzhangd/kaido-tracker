import roads from "./forest.json";
import { distance, track, originals, at } from "./course";

export type Location = { lat: number; lon: number };
export type Custom = Location & { name: string };
export type LegPoint = Location & { km: number };
export type Place = (typeof originals)[number] &
  Location & { leg: LegPoint[]; extra: number; gap: number };
const cache = new Map<string, Pick<Place, "leg" | "extra" | "km" | "gap">>();
// Each road sample points toward its closest reachable route access.
// Negative values encode a GPX track index. Costs are out-and-back estimates.
export function access(lat: number, lon: number) {
  const key = lat + "," + lon;
  const cached = cache.get(key);
  if (cached) return cached;
  const result = roadAccess(lat, lon);
  cache.set(key, result);
  return result;
}

// Live fixes are transient. Do not add a GPS trail to the place cache.
export function roadAccess(lat: number, lon: number) {
  let index = 0,
    min = Infinity;
  for (let i = 0; i < roads.length; i++) {
    const [y, x] = roads[i];
    const d =
      ((lat - 34 - y / 1e5) * 111) ** 2 + ((lon - 133 - x / 1e5) * 92) ** 2;
    if (d < min) {
      index = i;
      min = d;
    }
  }
  const gap = Math.sqrt(min);
  const points: Location[] = [{ lat, lon }];
  while (index >= 0) {
    const [y, x, parent] = roads[index];
    points.push({ lat: 34 + y / 1e5, lon: 133 + x / 1e5 });
    index = parent;
  }
  const start = track[-index - 1];
  const leg: LegPoint[] = [{ lat: start.lat, lon: start.lon, km: 0 }];
  for (const point of points.reverse()) {
    const p = leg[leg.length - 1];
    leg.push({
      ...point,
      km: p.km + distance(p.lat, p.lon, point.lat, point.lon),
    });
  }
  return { leg, km: start.km, extra: leg[leg.length - 1].km, gap };
}
export function imported({ name, lat, lon }: Custom): Place {
  return {
    name,
    lat,
    lon,
    photo: "",
    source: -1,
    info: "Imported from your map pin.",
    type: "Personal",
    island: "Google Maps",
    ...access(lat, lon),
  };
}
const locations: Record<string, number[]> = {
  si02: [34.35865, 133.1888],
  "food324-1": [34.305465, 133.156807],
  si05: [34.30404, 133.086996],
  si06: [34.25467, 133.054],
  food30: [34.19512, 132.967366],
  si07: [34.20157, 133.07519],
  si09: [34.12746, 133.022059],
  si10: [34.10985, 132.97695],
};
const more: [string, string, string, string, number, number, string][] = [
  [
    "Goto Soda Factory",
    "Mukaishima",
    "Food",
    "c26",
    34.40044,
    133.20418,
    "Look for the old soda workshop near the ferry. Take a break with a bottle of ramune before heading down the coast.",
  ],
  [
    "Willows Nursery",
    "Mukaishima",
    "Food",
    "c47",
    34.35844,
    133.19103,
    "A coastal pancake café facing the sea. Give yourself time for a sit-down breakfast or a snack before the bridge.",
  ],
  [
    "Innoshima Shimanami Beach",
    "Innoshima",
    "Scenic",
    "innoshima",
    34.355725,
    133.173955,
    "Take a short break below the suspension bridge. The shore gives you a different perspective on the crossing.",
  ],
  [
    "Mt. Shirataki",
    "Innoshima",
    "Scenic",
    "c32",
    34.344576,
    133.15795,
    "A steep climb followed by a walk past stone figures to the island panorama. Budget extra time for the final steps.",
  ],
  [
    "HAKKO Park",
    "Innoshima",
    "Culture",
    "c20",
    34.328782,
    133.137614,
    "Explore Manda’s fermentation exhibits, then take a breather in the seaside garden. Check tour availability before visiting.",
  ],
  [
    "Oyama Shrine",
    "Innoshima",
    "Culture",
    "c7",
    34.29386,
    133.17569,
    "Leave the main route for the island’s bicycle shrine. Look for cycling charms and a view over the harbor.",
  ],
  [
    "Kosanji Temple",
    "Setoda",
    "Culture",
    "c16",
    34.304386,
    133.090396,
    "Park near the entrance and explore the ornate temple buildings. Leave time for the white marble sculptures on the hill above.",
  ],
  [
    "Oyamazumi Shrine",
    "Omishima",
    "Culture",
    "shrine",
    34.24881,
    133.00376,
    "Walk through the old camphor trees and visit the treasure museum for its collection of swords and armor.",
  ],
  [
    "Omishima Brewery",
    "Omishima",
    "Food",
    "c39",
    34.247998,
    132.9993,
    "A local brewery in the shrine district. Pick up a bottle for after the ride or stop by once the bikes are parked for the night.",
  ],
  [
    "Utena Beach",
    "Omishima",
    "Scenic",
    "utena",
    34.237429,
    132.991867,
    "Pack a picnic for this quiet beach on the west coast. It works well as a longer side trip from the shrine.",
  ],
  [
    "Omishima Ikoi no Ie",
    "Omishima",
    "Culture",
    "ikoi",
    34.19468,
    132.953375,
    "A former wooden schoolhouse turned coastal lodge. Look for the outdoor sculpture museum nearby on this long island detour.",
  ],
  [
    "Hirakiyama Park",
    "Hakatajima",
    "Scenic",
    "c22",
    34.22874,
    133.06527,
    "Climb to the lookout for views of several bridges. Spring brings cherry blossoms. Add time for the uphill ride.",
  ],
  [
    "Sanwa Salt Ramen",
    "Hakatajima",
    "Food",
    "c46",
    34.203742,
    133.116063,
    "Head to Kinoura for a bowl of clear shio ramen seasoned with the island’s signature salt.",
  ],
  [
    "Miyakubo Port",
    "Oshima",
    "Scenic",
    "miyakubo",
    34.175008,
    133.077535,
    "Watch the boats crossing the channel or check the departure board for a tidal current cruise. Allow extra time for a boat trip.",
  ],
  [
    "Noshima Suigun",
    "Oshima",
    "Food",
    "c12",
    34.169617,
    133.08755,
    "A seafood lunch stop overlooking the fast currents around Noshima. Check lunch service before taking the harbor road.",
  ],
  [
    "Paysan Bakery",
    "Oshima",
    "Food",
    "c36",
    34.156384,
    133.029079,
    "Follow the quieter west coast roads for a small island bakery. Check baking days before making the detour.",
  ],
  [
    "Coriolis Coffee",
    "Oshima",
    "Food",
    "c14",
    34.148024,
    133.057493,
    "A small roastery and bookshop in a renovated building. A good place to sit down and browse before the last crossing.",
  ],
  [
    "Yoshiumi Rose Park",
    "Oshima",
    "Scenic",
    "c34",
    34.153467,
    133.03997,
    "Take a slow walk through the rose beds on the western side of Oshima. Best when the flowers are in season.",
  ],
];
export const stops: Place[] = [
  ...originals.map((s) => {
    const [lat, lon] = locations[s.photo] ?? [at(s.km).lat, at(s.km).lon];
    return { ...s, lat, lon, ...access(lat, lon) };
  }),
  ...more.map(([name, island, type, photo, lat, lon, info]) => ({
    name,
    island,
    type,
    photo,
    lat,
    lon,
    info,
    source: photo.startsWith("c") ? 2 : 0,
    ...access(lat, lon),
  })),
].sort((a, b) => a.km - b.km);
export function directions(place: Location) {
  return (
    "https://www.google.com/maps/dir/?api=1&travelmode=bicycling&destination=" +
    place.lat +
    "," +
    place.lon
  );
}
