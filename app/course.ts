import points from "./route.json";
// Setouchi Vélo HS/EH track, stored as latitude/longitude pairs.
let cumulative = 0;
export const track = points.map(([lat, lon], i) => {
  if (i)
    cumulative += distance(lat, lon, ...(points[i - 1] as [number, number]));
  return { lat, lon, km: cumulative, ...project(lat, lon) };
});
export function project(lat: number, lon: number) {
  // Web Mercator at z11, scaled to match the local OpenFreeMap basemap
  const merc = (a: number) => Math.asinh(Math.tan((a * Math.PI) / 180));
  const east = ((lon - 133.085) / 360) * 2048 * 1616;
  const south = ((merc(34.257) - merc(lat)) / Math.PI) * 1024 * 1616;
  const angle = (40 * Math.PI) / 180;
  return {
    x: east * Math.cos(angle) - south * Math.sin(angle),
    y: east * Math.sin(angle) + south * Math.cos(angle),
  };
}
export function distance(a: number, b: number, c: number, d: number) {
  return Math.hypot(
    (a - c) * 111.19,
    (b - d) * 111.19 * Math.cos(((a + c) * Math.PI) / 360),
  );
}
export const total = cumulative;
export function at(km: number) {
  return track.find((p) => p.km >= km) ?? track[track.length - 1];
}
export function nearest(
  lat: number,
  lon: number,
  prior: number,
  line: ReadonlyArray<{ lat: number; lon: number; km: number }> = track,
) {
  let best = Infinity,
    offset = Infinity,
    km = 0;
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1],
      q = line[i];
    const dx = (q.lon - p.lon) * 92,
      dy = (q.lat - p.lat) * 111;
    const t = Math.max(
      0,
      Math.min(
        1,
        ((lon - p.lon) * 92 * dx + (lat - p.lat) * 111 * dy) /
          (dx * dx + dy * dy || 1),
      ),
    );
    const gap = distance(
      lat,
      lon,
      p.lat + (q.lat - p.lat) * t,
      p.lon + (q.lon - p.lon) * t,
    );
    const pos = p.km + t * (q.km - p.km);
    const score =
      gap + Math.min(gap * 0.75, 0.02, Math.abs(prior - pos) * 0.05);
    if (score < best) {
      best = score;
      offset = gap;
      km = pos;
    }
  }
  return { offset, km };
}
export const checkpoints = [
  { km: 0, name: "Onomichi" },
  { km: 11.2, name: "Innoshima Bridge" },
  { km: 23.4, name: "Ikuchi Bridge" },
  { km: 31.2, name: "Setoda" },
  { km: 40.3, name: "Tatara Shimanami Park" },
  { km: 49.9, name: "Hakata Beach" },
  { km: 64.1, name: "Yoshiumi Iki Iki Kan" },
  { km: 66.3, name: "Kurushima Strait" },
  { km: total, name: "Imabari" },
];
export const sources = [
  ["Visit Shimanami", "https://visitshimanami.com/suggested-itineraries/419/"],
  [
    "Little Grunts",
    "https://www.littlegrunts.com/bike-touring-shimanami-kaido/",
  ],
  ["Cyclo no Ie", "https://www.cyclonoie.com/en/shimanamikaido-e/"],
  [
    "Visit Shimanami · Ikuchijima",
    "https://visitshimanami.com/area-guides/ikuchijima/",
  ],
  [
    "Visit Shimanami · Omishima",
    "https://visitshimanami.com/area-guides/omishima/",
  ],
  [
    "Visit Shimanami · Oshima",
    "https://visitshimanami.com/area-guides/oshima/",
  ],
];
export const originals = [
  {
    km: 7,
    name: "Tachibana Coast",
    island: "Mukaishima",
    type: "Scenic",
    photo: "si02",
    source: 0,
    info: "Follow the shoreline for a stretch of open water views. Look for the cafés along the coast if you want an early lunch.",
  },
  {
    km: 22,
    name: "Hassaku Kobo Matsuura",
    island: "Innoshima",
    type: "Food",
    photo: "food324-1",
    source: 1,
    info: "Try the soft daifuku filled with local citrus and white bean paste. Fruit changes with the season. Check the shop hours before detouring near Ikuchi Bridge.",
  },
  {
    km: 23.4,
    name: "Ikuchi Bridge",
    island: "Innoshima",
    type: "Scenic",
    photo: "bridge",
    source: 0,
    info: "Take in the channel from the cycle path, then watch for outdoor sculptures on the Ikuchijima side.",
  },
  {
    km: 31.4,
    name: "Shiomachi Shopping Street",
    island: "Setoda",
    type: "Culture",
    photo: "si05",
    source: 0,
    info: "Park your bike and wander Setoda’s old shopping street toward the port. Look for lemon snacks and the narrow lanes between the traditional shopfronts.",
  },
  {
    km: 39.6,
    name: "Tatara Shimanami Park",
    island: "Omishima",
    type: "Scenic",
    photo: "si06",
    source: 0,
    info: "Frame the cable-stayed bridge behind the Cyclist’s Sanctuary monument. A useful place to rest and refill near the middle of the ride.",
  },
  {
    km: 44,
    name: "Bubuka",
    island: "Omishima",
    type: "Food",
    photo: "food30",
    source: 1,
    info: "Allow extra time for a substantial detour to the south coast. Reserve ahead for lunch or enjoy dessert overlooking the sea. Check opening days before leaving the route.",
  },
  {
    km: 49.5,
    name: "Hakata Beach",
    island: "Hakatajima",
    type: "Food",
    photo: "si07",
    source: 0,
    info: "Stop at Marine Oasis Hakata for the local salt soft serve, then walk down to the sand for views toward the Hakata–Oshima Bridge.",
  },
  {
    km: 60.9,
    name: "Yoshiumi Iki Iki Kan",
    island: "Oshima",
    type: "Food",
    photo: "si09",
    source: 0,
    info: "Pick out seafood to grill at the roadside station by the Kurushima Strait. Leave time for the barbecue and the long bridge crossing.",
  },
  {
    km: 65.9,
    name: "Sunrise Itoyama",
    island: "Imabari",
    type: "Scenic",
    photo: "si10",
    source: 0,
    info: "Take a break on the Imabari side of the Kurushima Kaikyo Bridge for a wide view back across the strait.",
  },
];
