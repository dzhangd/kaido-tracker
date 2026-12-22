import roads from "./forest.json";
import { distance, track, originals, at } from "./course";
import { photos, type Credit } from "./photos";

export type Location = { lat: number; lon: number };
export type Custom = Location & { name: string };
export type LegPoint = Location & { km: number };
export type Place = (typeof originals)[number] &
  Location & {
    leg: LegPoint[];
    extra: number;
    gap: number;
    // Page about this stop. Others use their numbered source
    link?: string;
    // Openly licensed photos need their author and license shown
    credit?: Credit;
  };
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
  [
    "Setoda Sunset Beach",
    "Ikuchijima",
    "Scenic",
    "sunset",
    34.280066,
    133.073107,
    "Take the palm-lined cycle path to the beach for a swim break or a picnic. If you’re staying in Setoda, check how much daylight you’ll need to ride back.",
  ],
  [
    "Hill of Hope",
    "Setoda",
    "Culture",
    "hill",
    34.303299,
    133.088828,
    "Leave your bike at Kosanji and walk up to the white marble terraces. Combine the hill and temple in one visit and allow time to explore on foot.",
  ],
  [
    "Setoda Port",
    "Setoda",
    "Scenic",
    "setodaport",
    34.304702,
    133.084285,
    "Roll down from Shiomachi Street to the harbor. Watch the ferries and take a waterfront break before heading for the beach.",
  ],
  [
    "WAKKA",
    "Omishima",
    "Food",
    "wakka",
    34.264249,
    133.043214,
    "Follow the coast north of Tatara Park for a café overlooking the water. The cycling hotel also has showers and laundry. Check availability separately if staying overnight.",
  ],
  [
    "Tokoro Museum",
    "Omishima",
    "Culture",
    "tokoro",
    34.214932,
    132.952402,
    "A long trip across the island for contemporary sculpture and sea views. Pair it with the nearby Toyo Ito architecture museum if you have a spare half day.",
  ],
  [
    "Omishima Bridge",
    "Omishima",
    "Scenic",
    "omibridge",
    34.214342,
    133.058267,
    "Look for the steel arch as the bike path turns toward the strait. Stop clear of the path on the approach for a photo.",
  ],
  [
    "Murakami Kaizoku Museum",
    "Oshima",
    "Culture",
    "museum",
    34.16889,
    133.087614,
    "Take the coast road from Miyakubo to explore how the Murakami clan navigated these currents. Pair the museum with seafood at nearby Noshima Suigun.",
  ],
  [
    "Mt. Kiro Observatory",
    "Oshima",
    "Scenic",
    "kiro",
    34.11993,
    133.033502,
    "A steep side climb to a panoramic deck over the Kurushima Strait. Add a generous climbing allowance to the stop time because the app uses your average pace.",
  ],
];
// Checked against the linked guide. Coordinates come from OpenStreetMap or the
// map on that page. Bridges are pinned on the route. Photos are in photos.ts. Every pin but Onomichi U2 sits within the
// 350 m road limit that also applies to imported places.
const guided: [string, string, string, number, number, string, string][] = [
  [
    "Onomichi U2",
    "Onomichi",
    "Food",
    34.401957,
    133.189906,
    "A waterfront warehouse turned cyclist hub with a café, bakery, restaurant and Giant bike shop. An easy place to eat before the ferry.",
    "attractions/688",
  ],
  [
    "Onomichi Ramen Tani",
    "Onomichi",
    "Food",
    34.404511,
    133.193033,
    "Soy-based Onomichi ramen with flat noodles, right by the station. Order from the ticket machine inside the door. Check closing days first.",
    "attractions/1001",
  ],
  [
    "Jikoji Temple",
    "Onomichi",
    "Culture",
    34.407237,
    133.195775,
    "Look for the stone gate and the hand-squeezed clay Buddhas. It is one stop on Onomichi’s temple walk, so allow time to explore on foot.",
    "attractions/609",
  ],
  [
    "Cat Alley",
    "Onomichi",
    "Culture",
    34.410557,
    133.200455,
    "A narrow 200 m lane of painted stone cats, small shops and cafés below Senkoji. Leave the bike at the bottom and walk.",
    "attractions/686",
  ],
  [
    "Senkoji Temple",
    "Onomichi",
    "Culture",
    34.410366,
    133.198682,
    "The best known of Onomichi’s hillside temples, reached by ropeway or on foot. Allow extra time for the hill.",
    "area-guides/onomichi",
  ],
  [
    "Iwashijima Itsukushima Shrine",
    "Mukaishima",
    "Culture",
    34.377264,
    133.156856,
    "Cross the red bridge to a white sand beach where the shrine gate appears to float at high tide. A quiet detour off the Blue Line.",
    "attractions/603",
  ],
  [
    "Mt. Takami Observatory",
    "Mukaishima",
    "Scenic",
    34.368077,
    133.207093,
    "A 283 m summit with a wide view over the islands and Innoshima Bridge. Cherry trees bloom here in spring. Allow extra time for the climb.",
    "attractions/601",
  ],
  [
    "Mukaishima Orchid Center",
    "Mukaishima",
    "Scenic",
    34.376175,
    133.206906,
    "A flower stop on the north side of Mt. Takami. Combine it with the observatory if you are already climbing. Check opening days first.",
    "area-guides/mukaishima",
  ],
  [
    "Innoshima Bridge",
    "Mukaishima",
    "Scenic",
    34.3557,
    133.17641,
    "Look out from the crossing for islands on both sides and the Ohamasaki lighthouse on the Innoshima shore.",
    "features/1032",
  ],
  [
    "Ohamasaki Lighthouse",
    "Innoshima",
    "Scenic",
    34.357885,
    133.173409,
    "A lighthouse dating from 1877, close to Innoshima Bridge. A short side trip from Shimanami Beach.",
    "features/1032",
  ],
  [
    "Hassaku-ya",
    "Innoshima",
    "Food",
    34.355469,
    133.172938,
    "Mochi filled with a whole segment of hassaku citrus, with counter seats facing the water. It can sell out. Check closing days first.",
    "attractions/976",
  ],
  [
    "Sea Bridge Book Cafe",
    "Innoshima",
    "Food",
    34.357188,
    133.168421,
    "A café beside Shimanami Beach, below the bridge. A handy break just before or after the crossing.",
    "features/1005",
  ],
  [
    "Innoshima Flower Center",
    "Innoshima",
    "Scenic",
    34.345115,
    133.152237,
    "Free gardens with a wide lawn and flowers that change with the season. Check closing days first.",
    "attractions/599",
  ],
  [
    "Innoshima Suigun Castle",
    "Innoshima",
    "Culture",
    34.327972,
    133.16641,
    "A hilltop museum in the shape of a castle, with weapons and documents from the Murakami seafarers. Check closing days first.",
    "attractions/593",
  ],
  [
    "Honinbo Shusaku Go Museum",
    "Innoshima",
    "Culture",
    34.328092,
    133.183908,
    "A small museum about the Go master Honinbo Shusaku on the east side of the island. Check closing days first.",
    "https://dive-hiroshima.com/en/explore/1557/",
  ],
  [
    "Cafe Nanohana",
    "Innoshima",
    "Food",
    34.304095,
    133.153363,
    "A café that caters to cyclists, just south of Ikuchi Bridge. Check opening hours before counting on it.",
    "area-guides/innoshima",
  ],
  [
    "Jizobana",
    "Innoshima",
    "Scenic",
    34.298086,
    133.209556,
    "A Jizo figure carved into a shoreline rock in the island’s far southeast. It can be viewed at low tide, so check the tides before this long detour.",
    "area-guides/innoshima",
  ],
  [
    "Setoda Dolce",
    "Setoda",
    "Food",
    34.309794,
    133.115947,
    "Gelato with a sea view, right on the coast road between Ikuchi Bridge and Setoda.",
    "area-guides/ikuchijima",
  ],
  [
    "Kojoji Temple",
    "Setoda",
    "Culture",
    34.306479,
    133.086753,
    "Climb the stone steps to a three-story pagoda from the 15th century, with views across Setoda’s rooftops and harbor.",
    "attractions/440",
  ],
  [
    "Hirayama Ikuo Museum of Art",
    "Setoda",
    "Culture",
    34.305518,
    133.089983,
    "Paintings of Buddhist heritage and the Silk Road by an artist born in Setoda. The tea lounge looks onto the garden.",
    "attractions/443",
  ],
  [
    "SOIL Setoda",
    "Setoda",
    "Food",
    34.304264,
    133.084248,
    "A café and restaurant with guest rooms, across the street from Setoda Port. Check availability separately if staying overnight.",
    "attractions/774",
  ],
  [
    "Lemon & Cafe Shiomachi-tei",
    "Setoda",
    "Food",
    34.304423,
    133.086271,
    "Curry, lemon drinks and lemon cake in a traditional house on the old shopping street. Check closing days first.",
    "attractions/778",
  ],
  [
    "Cafe Via Shimanami",
    "Setoda",
    "Food",
    34.304423,
    133.086475,
    "Coffee, lemonade and cycle wear from an owner who rides. On the old shopping street in Setoda.",
    "attractions/783",
  ],
  [
    "Yubune Bathhouse",
    "Setoda",
    "Culture",
    34.304375,
    133.084961,
    "A public bath and sauna open to day visitors, using local citrus. Check bathing hours and prices before stopping.",
    "attractions/769",
  ],
  [
    "Koneshima Bridge",
    "Setoda",
    "Scenic",
    34.308014,
    133.083242,
    "The bright orange bridge from Setoda to a small citrus island. Cross for a quiet loop of about 10 km if you have time.",
    "area-guides/ikuchijima",
  ],
  [
    "Lemon Valley",
    "Setoda",
    "Scenic",
    34.262234,
    133.070943,
    "The path curves up through lemon groves toward Tatara Bridge. Look for the lemon-themed photo spots and the iron dinosaur at the top.",
    "attractions/439",
  ],
  [
    "Tatara Bridge",
    "Setoda",
    "Scenic",
    34.26341,
    133.0703,
    "Its towers rise more than 200 m above the sea. It was the world’s longest cable-stayed bridge when it opened in 1999.",
    "features/1032",
  ],
  [
    "Shimanami Coffee",
    "Omishima",
    "Food",
    34.256099,
    133.054937,
    "A coffee truck in a garden above Tatara Shimanami Park, with views of the bridge. Listed as open on weekends and holidays only.",
    "attractions/787",
  ],
  [
    "Omishima Limone",
    "Omishima",
    "Food",
    34.227013,
    133.050588,
    "A little shop selling homemade limoncello and other lemon treats close to the Blue Line. Save the alcohol for after the ride.",
    "area-guides/omishima",
  ],
  [
    "Munimal Cafe Ganpuku",
    "Omishima",
    "Food",
    34.288832,
    133.031382,
    "Carefully brewed coffee and desserts by the sea, on the road to the Rabbit Island ferry. Open only part of the week, so check first.",
    "attractions/970",
  ],
  [
    "Shimanami Station Mishima",
    "Omishima",
    "Food",
    34.248907,
    133.005493,
    "A roadside station near Oyamazumi Shrine with local products and showers. A useful break in the middle of the island.",
    "attractions/547",
  ],
  [
    "Omishima Museum of Art",
    "Omishima",
    "Culture",
    34.249129,
    133.003364,
    "The city art museum, a short walk from Oyamazumi Shrine. Check the exhibition calendar and closing days first.",
    "https://www.city.imabari.ehime.jp/museum/omishima/",
  ],
  [
    "Omishima Maritime Museum",
    "Omishima",
    "Culture",
    34.247799,
    133.004356,
    "See the Hayama Maru, a boat used for Emperor Showa’s marine research. It stands beside Oyamazumi Shrine.",
    "https://jal.japantravel.com/ehime/omishima-maritime-museum/4622",
  ],
  [
    "Co-Living & Cafe SANDO",
    "Omishima",
    "Food",
    34.248677,
    133.002784,
    "A café and guesthouse built around a shared space near Oyamazumi Shrine. Check café hours first.",
    "area-guides/omishima",
  ],
  [
    "Mare Gracia Onsen",
    "Omishima",
    "Culture",
    34.241648,
    132.994007,
    "A seaside hot spring with indoor and open-air baths, across the road from Utena Beach. Bring a towel or buy one there.",
    "attractions/541",
  ],
  [
    "Hakata Salt Factory",
    "Omishima",
    "Culture",
    34.240461,
    132.994218,
    "Free exhibits on how the well-known Hakata salt is made, with a tasting corner. Next to Mare Gracia. Check closing days first.",
    "attractions/543",
  ],
  [
    "Toyo Ito Museum of Architecture",
    "Omishima",
    "Culture",
    34.213436,
    132.950408,
    "Two striking buildings above the sea show the architect’s work. Pair it with the Tokoro Museum nearby on this long, hilly detour.",
    "attractions/803",
  ],
  [
    "Ken Iwata Mother and Child Museum",
    "Omishima",
    "Culture",
    34.194467,
    132.953919,
    "Sculptures of mothers and children next to Omishima Ikoi no Ie. Check closing days before the long ride out.",
    "attractions/810",
  ],
  [
    "Patisserie T’s Cafe Tamaya",
    "Hakatajima",
    "Food",
    34.202774,
    133.09288,
    "Lunch, cakes and sea views on the south side of the island. It is easy to miss from the road. Check closing days first.",
    "area-guides/hakatajima",
  ],
  [
    "Shimanami Dolphin Farm",
    "Hakatajima",
    "Culture",
    34.19981,
    133.076422,
    "Paid sessions with resident dolphins next to Hakata Beach. Check times and prices before stopping.",
    "area-guides/hakatajima",
  ],
  [
    "Funaori Strait Viewpoint",
    "Hakatajima",
    "Scenic",
    34.196993,
    133.08655,
    "Watch fast currents run through a narrow channel with the Hakata–Oshima Bridge behind. The name means “break boat strait.”",
    "area-guides/hakatajima",
  ],
  [
    "Michikajima Campsite",
    "Hakatajima",
    "Scenic",
    34.19583,
    133.074844,
    "A basic campsite on a tiny island beneath the Hakata–Oshima Bridge. Confirm current camping rules before planning a night here.",
    "area-guides/hakatajima",
  ],
  [
    "Okiura Beach",
    "Hakatajima",
    "Scenic",
    34.193371,
    133.112192,
    "A 1 km beach on the south side of the island, popular with locals. A calm detour well away from the Blue Line.",
    "features/1005",
  ],
  [
    "Furusato Rekishi Park",
    "Hakatajima",
    "Culture",
    34.208058,
    133.119621,
    "A small history museum on a hill, with views over ships being built in the yard below. Check opening days first.",
    "area-guides/hakatajima",
  ],
  [
    "Mt. Karei Observatory",
    "Oshima",
    "Scenic",
    34.184067,
    133.070446,
    "Look down on Noshima, the old Murakami stronghold, and the swirling tides around it. Allow extra time for the climb.",
    "attractions/561",
  ],
  [
    "Oshima White Sand Beach",
    "Oshima",
    "Scenic",
    34.12991,
    133.018039,
    "A quiet strip of white sand facing the Kurushima Strait Bridge. There are no facilities, so use Yoshiumi Iki Iki Kan nearby.",
    "features/1005",
  ],
  [
    "Kurushima Kaikyo Bridge",
    "Imabari",
    "Scenic",
    34.11788,
    132.99122,
    "Look down at the currents and passing ships from a crossing more than 4 km long. Keep left and ride in single file.",
    "attractions/568",
  ],
  [
    "Kurushima Strait Observatory",
    "Imabari",
    "Scenic",
    34.114036,
    132.977602,
    "Terraces overlooking the bridge and tides near the Imabari end of the crossing, with exhibits and a small shop.",
    "attractions/570",
  ],
];
const guide: Record<string, number> = {
  sunset: 3,
  hill: 3,
  setodaport: 3,
  wakka: 4,
  museum: 5,
  kiro: 5,
};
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
    source: guide[photo] ?? (photo.startsWith("c") ? 2 : 0),
    ...access(lat, lon),
  })),
  ...guided.map(([name, island, type, lat, lon, info, link]) => ({
    name,
    island,
    type,
    photo: photos[name]?.file ?? "",
    credit: photos[name],
    lat,
    lon,
    info,
    source: 0,
    link: link.startsWith("https")
      ? link
      : "https://visitshimanami.com/" + link + "/",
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
