import test from "node:test";
import assert from "node:assert/strict";
import { nearest, total } from "../app/course";
import { stops } from "../app/places";
import { emptyTravel, locate } from "../app/itinerary";
import { rejoinRoute, remainingCourse } from "../app/rejoin";

const shrine = stops.find((s) => s.name === "Oyamazumi Shrine")!;
const main = nearest(shrine.lat, shrine.lon, 0);
test("Spontaneous detour uses road distance and updates either finish direction", () => {
  const r = rejoinRoute(shrine, 6, main.offset, main.km, false)!;
  assert.ok(r.distance && r.distance > main.offset);
  assert.equal(
    remainingCourse(30, false, total, r),
    r.distance + (total - r.km),
  );
  assert.ok(
    Math.abs(remainingCourse(30, true, total, r) - r.distance - r.km) < 0.001,
  );
  assert.equal(rejoinRoute(r.entry, 5, 0, r.km, true), null);
});
test("GPS drift doesn't repeatedly toggle guidance", () => {
  assert.equal(rejoinRoute(shrine, 10, 0.06, 40, false), null);
  assert.ok(rejoinRoute(shrine, 10, 0.06, 40, true));
  assert.equal(rejoinRoute(shrine, 120, 0.09, 40, false), null);
});
test("Unmapped positions cannot produce a cycling ETA", () => {
  const r = rejoinRoute({ lat: 35, lon: 136 }, 5, 200, 0, false)!;
  assert.equal(r.distance, null);
  assert.equal(r.leg.length, 0);
});
test("An intended detour stays active even between sparse road samples", () => {
  const ride = {
    progress: 0,
    reverse: false,
    visits: [{ name: shrine.name, minutes: 20 }],
    custom: [],
    travel: emptyTravel,
    dayGoal: 0,
  };
  const path = shrine.leg;
  for (let i = 1; i < path.length; i++) {
    const lat = (path[i - 1].lat + path[i].lat) / 2;
    const lon = (path[i - 1].lon + path[i].lon) / 2;
    const m = nearest(lat, lon, 40);
    const fix = locate(ride, lat, lon, m, 10000);
    assert.equal(rejoinRoute({ lat, lon }, 5, fix.offset, m.km, false), null);
  }
});
