import test from "node:test";
import assert from "node:assert/strict";
import { nearest, total } from "../app/course";
import { stops } from "../app/places";
import { emptyTravel, locate } from "../app/itinerary";
import { rejoinRoute, remainingCourse } from "../app/rejoin";
import { skyAt, skyColors } from "../app/sky";
import { closest, emptyLog, record, sleep, summarize } from "../app/stats";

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
test("Sunset card follows the sun and keeps its text readable all day", () => {
  const luminance = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map((v) => {
      const c = Number(v) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (let h = -90; h <= 90; h += 0.5) {
    const c = skyColors(h);
    for (const color of [c.top, c.mid, c.sea])
      assert.ok(1.05 / (luminance(color) + 0.05) >= 4.5, h + " " + color);
  }
  const at = (time: string) =>
    skyAt(Date.parse("2026-12-22T" + time + ":00+09:00"), 34.1, 133);
  assert.equal(at("03:00").up, false);
  assert.ok(Math.abs(at("12:05").progress - 0.5) < 0.02);
  assert.ok(at("16:30").up && at("16:30").progress > 0.9);
  assert.equal(at("20:00").up, false);
  assert.equal(at("20:00").dark, 1);
  assert.ok(at("20:00").night < at("23:59").night);
  assert.ok(at("23:59").night < at("03:00").night);
});
const min = 60000;
const noon = Date.parse("2026-12-23T12:00:00+09:00");
test("Ride stats add up by day and skip untrusted movement", () => {
  const fix = { day: 1, from: 0, to: 1, hours: 1 / 60 };
  let log = record({ ...emptyLog, full: true }, { ...fix, t: noon, speed: 0 });
  log = record(log, { ...fix, t: noon + min, to: 2, speed: 18 });
  log = record(log, { ...fix, t: noon + 60 * min, hours: 1, speed: 0 });
  log = record(log, { ...fix, day: 2, t: noon + 1440 * min, speed: 30 });
  assert.deepEqual(
    log.days.map((d) => d.day),
    [1, 2],
  );
  assert.ok(Math.abs(log.days[0].hours - 1 / 60) < 1e-9);
  assert.ok(Math.abs(log.days[0].km - 0.3) < 1e-9);
  assert.equal(log.days[0].top, 18);
  assert.equal(log.days[0].start, noon);
});
test("A stop counts once you stay, not when you ride past", () => {
  const fix = { day: 1, from: 5, to: 5, speed: 0, hours: 0 };
  let log = record(emptyLog, { ...fix, t: noon, near: "Cafe" });
  log = record(log, { ...fix, t: noon + min });
  assert.equal(log.stops.length, 0);
  log = record(log, { ...fix, t: noon + 2 * min, near: "Park" });
  // The phone was locked in between, so only two fixes exist
  log = record(log, { ...fix, t: noon + 22 * min, near: "Park" });
  log = record(log, { ...fix, t: noon + 25 * min, near: "Park" });
  assert.equal(log.stops.length, 1);
  assert.equal(log.stops[0].until - log.stops[0].at, 23 * min);
  // Waking up at the same place is a new day, not a 14 hour stop
  log = record(log, { ...fix, day: 2, t: noon + 1200 * min, near: "Park" });
  assert.equal(log.stops.length, 1);
  log = sleep(log, "Inn", 2, noon + 1210 * min);
  assert.ok(log.stops[1].overnight);
});
test("A trip that began before stats existed still gets an honest recap", () => {
  const ride = { day: 2, last: noon, calories: 900, reverse: false };
  const bare = summarize({ ...ride, log: emptyLog });
  assert.equal(bare.recorded, false);
  assert.equal(bare.began, 0);
  assert.equal(bare.top, 0);
  assert.ok(bare.margin > 240 && bare.margin < 330);
  const log = record(emptyLog, {
    t: noon - 60 * min,
    day: 2,
    from: 40.3,
    to: 41,
    speed: 15,
    hours: 1 / 60,
  });
  const half = summarize({ ...ride, log });
  assert.equal(half.since, 40.3);
  assert.equal(half.began, 0);
});
test("A bookmarked place wins over a nearer pin in a dense town", () => {
  const port = stops.find((s) => s.name === "Kosanji Temple")!;
  const other = { ...port, name: "Next door", lat: port.lat + 0.0005 };
  const list = [port, other];
  const here = [port.lat + 0.0005, port.lon] as const;
  assert.equal(closest(...here, list), "Next door");
  assert.equal(closest(...here, list, [port.name]), port.name);
  assert.equal(closest(...here, list, [port.name], "Next door"), "Next door");
  assert.equal(closest(port.lat + 0.01, port.lon, list, [port.name]), undefined);
});
