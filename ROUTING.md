# Route and detour data

The base track in `app/route.json` follows [Setouchi Vélo HS/EH](https://setouchivelo.jp/en/route/route-349/). Its southern end is Sunrise Itoyama in Imabari, before the train station. Milestones are approximate distances along that track.

## Map data

The [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provide the map data under the Open Database License (ODbL). The derived street lookup in `app/forest.json` is distributed under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The basemap uses OpenFreeMap. The lookup uses the Chugoku and Shikoku extracts from [Geofabrik](https://download.geofabrik.de/asia/japan.html).

The lookup stores a shortest path back to the course for each sampled road point. To decode a row [y, x, parent], use latitude 34 + y / 100000 and longitude 133 + x / 100000. Follow each nonnegative parent to the next row. A negative parent ends at GPX point -parent - 1. The index depends on the order and density of the original GPX. Rebuild it when changing the main track.

The lookup was built by selecting local streets and cycle paths, excluding roads tagged for motor vehicles only or with explicit private or prohibited access, and running multi-source Dijkstra from road points within 18 m of the track. It treats edges as undirected and simplifies samples to about 20 m apart. It does not resolve one-way streets, turn restrictions, grades, construction or bridge access. Short links between the pin and street are approximate. Google Maps handles turn-by-turn cycling directions where available.

## Trip planning

A bookmark only saves a pin. Adding it to the ride adds a separate round trip from its access point plus the selected stay. Stops are ordered along the route. Trips to nearby places may share streets, so combining them in person may be quicker. Estimates exclude unscheduled breaks and ferry waits. GPS positions stay in the browser. The optional short-link resolver requests a redirect from Google without following the resulting URL. No ride database is used.

Photographs and travel guidance are credited in the stop details. Sources include [Visit Shimanami](https://visitshimanami.com/suggested-itineraries/419/), [Little Grunts](https://www.littlegrunts.com/bike-touring-shimanami-kaido/) and [Cyclo no Ie](https://www.cyclonoie.com/en/shimanamikaido-e/). Confirm photo reuse rights before public distribution. The photos listed in `app/photos.ts` are openly licensed ones from Wikimedia Commons, cropped and resized; keep their credit lines, and note that the CC BY-SA ones stay under that licence.
