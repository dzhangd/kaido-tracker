"use client";
import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowRight,
  ArrowLeftRight,
  Bookmark,
  Bike,
  Flame,
  BatteryCharging,
  ChevronDown,
  ChevronRight,
  Clock3,
  Compass,
  Flag,
  MapPin,
  Navigation,
  Pause,
  Settings2,
  Sunset,
  X,
  Camera,
  Utensils,
  Landmark,
  ExternalLink,
  Check,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  Route,
} from "lucide-react";
import { getTimes } from "suncalc";
import { total, at, checkpoints, sources, nearest } from "./course";
import MapView from "./Map";
import { rejoinRoute, remainingCourse, type Rejoin } from "./rejoin";
import { distance } from "./course";
import { activeCalories, dayInJapan, type Assist } from "./effort";
import Import from "./Import";
import TripSetup from "./TripSetup";
import SunScene from "./SunScene";
import Wrapped from "./Wrapped";
import { closest, emptyLog, record, sleep, summarize } from "./stats";
import { skyAt } from "./sky";
import {
  catalog,
  itinerary,
  locate,
  emptyTravel,
  type Visit,
} from "./itinerary";
import { type Custom, type Place, directions } from "./places";
const initial = {
  overnight: "",
  started: false,
  custom: [] as Custom[],
  visits: [] as Visit[],
  travel: emptyTravel,
  day: 1,
  dayGoal: 0,
  calories: 0,
  weight: 70,
  assist: "none" as Assist,
  active: false,
  reverse: false,
  progress: 0,
  goal: 0,
  pace: 15,
  measured: 0,
  saved: [] as string[],
  last: 0,
  log: emptyLog,
};
type Ride = typeof initial;
const key = "kaido-ride-1";
function read() {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try {
      const record = window[name].getItem(key);
      if (record) {
        const parsed = JSON.parse(record);
        if (!parsed.visits) {
          for (const field of ["dayGoal", "goal"]) {
            const value = parsed[field];
            if (value) {
              const km = parsed.reverse ? total - value : value;
              const revised =
                checkpoints[
                  [0, 9.1, 23.4, 31.4, 39.6, 49.5, 60.9, 65.9, total].findIndex(
                    (k) => Math.abs(km - k) < 0.001,
                  )
                ];
              if (revised) {
                const next = parsed.reverse ? total - revised.km : revised.km;
                if (field === "dayGoal" && parsed.progress >= value)
                  parsed.progress = Math.max(parsed.progress, next);
                parsed[field] = next;
              }
            }
          }
        }
        return {
          ...initial,
          started: !!(parsed.active || parsed.last || parsed.progress),
          ...parsed,
        } as Ride;
      }
    } catch {}
  }
  return initial;
}
const subscribe = () => () => {};
function clock(t: number) {
  return new Date(t).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function duration(min: number) {
  const m = Math.round(Math.abs(min));
  return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + " min";
}
const views = ["Ride", "Explore", "Saved"];
export default function Home() {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return ready ? <Tracker /> : <main aria-label="Loading ride" />;
}
function Tracker() {
  const [ride, set] = useState<Ride>(read),
    [now, time] = useState(Date.now),
    [tab, view] = useState(0),
    [modal, show] = useState(""),
    [notice, warn] = useState(""),
    [filter, choose] = useState("All"),
    [storageError, lost] = useState(false);
  const [rejoin, setRejoin] = useState<Rejoin | null>(null);
  const [search, query] = useState("");
  const [stay, setStay] = useState(20);
  const [group, groupStops] = useState<string[]>([]);
  const strip = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const { reverse, progress, pace, measured, goal, last, saved } = ride;
  const { dayGoal, day, calories, weight, assist } = ride;
  const resting =
    !ride.active &&
    !ride.travel.name &&
    !!dayGoal &&
    progress >= dayGoal &&
    progress < total;
  const newDate = !!last && dayInJapan(now) > dayInJapan(last);
  const active = ride.active && !newDate;
  const currentRide = useRef(ride);
  useEffect(() => {
    currentRide.current = ride;
  }, [ride]);
  const stops = catalog(ride.custom);
  const lodging = stops.find((p) => p.name === ride.overnight);
  const entryKm = rejoin ? (reverse ? total - rejoin.km : rejoin.km) : progress;
  const planned = itinerary(
    rejoin ? { ...ride, progress: entryKm, travel: emptyTravel } : ride,
    stops,
    now,
  );
  const unavailable = rejoin?.distance === null;

  const update = (patch: Partial<Ride>) => set((r) => ({ ...r, ...patch }));
  useEffect(() => {
    let ok = false;
    for (const name of ["localStorage", "sessionStorage"] as const) {
      try {
        window[name].setItem(key, JSON.stringify(ride));
        ok = true;
      } catch {}
    }
    if (!ok) queueMicrotask(() => lost(true));
  }, [ride]);
  useEffect(() => {
    const tick = () => time(Date.now());
    const timer = setInterval(tick, 5000);
    window.addEventListener("pageshow", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", tick);
    };
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!active) return;

    let id: number | undefined,
      alive = true,
      offCourse = false,
      freeSample: { t: number; lat: number; lon: number } | undefined,
      sample: { t: number; km: number; meter: number } | undefined;
    const fail = (message: string) => {
      if (!alive) return;
      warn(message);
      set((r) => ({ ...r, active: false }));
    };
    const start = () => {
      if (!navigator.geolocation || !window.isSecureContext) {
        fail(
          "GPS requires HTTPS or localhost and a browser with location access.",
        );
        return;
      }
      if (id !== undefined) navigator.geolocation.clearWatch(id);
      id = navigator.geolocation.watchPosition(
        ({ coords, timestamp }) => {
          if (!alive) return;
          if (coords.accuracy > 150) {
            warn("Weak GPS signal. Waiting for a more accurate position.");
            return;
          }
          const t = Date.now();
          time(t);
          const main = nearest(
            coords.latitude,
            coords.longitude,
            sample?.km ?? (reverse ? total : 0),
          );
          const match = locate(
            currentRide.current,
            coords.latitude,
            coords.longitude,
            main,
            t,
          );
          const position = { lat: coords.latitude, lon: coords.longitude };
          const near = closest(
            position.lat,
            position.lon,
            catalog(currentRide.current.custom),
            currentRide.current.saved,
            currentRide.current.log.near?.name,
          );
          const reconnect = rejoinRoute(
            position,
            coords.accuracy,
            match.offset,
            main.km,
            offCourse,
          );
          setRejoin(reconnect);
          warn("");
          if (reconnect) {
            offCourse = true;
            sample = undefined;
            // Measure movement between fixes. A different road access point
            // can change the remaining distance without the rider moving.
            const h = freeSample ? (timestamp - freeSample.t) / 3600000 : 0;
            const speed =
              freeSample && h > 0
                ? distance(
                    freeSample.lat,
                    freeSample.lon,
                    position.lat,
                    position.lon,
                  ) / h
                : 0;
            const valid =
              reconnect.distance !== null &&
              h >= 1 / 120 &&
              h <= 5 / 60 &&
              speed >= 2 &&
              speed <= 55;
            if (!freeSample || h >= 1 / 120)
              freeSample = { ...position, t: timestamp };
            set((r) =>
              !r.active
                ? r
                : {
                    ...r,
                    last: timestamp,
                    log: record(r.log, {
                      t: timestamp,
                      day: r.day,
                      from: r.progress,
                      to: r.progress,
                      speed: valid ? speed : 0,
                      hours: h,
                      near,
                    }),
                    measured: valid
                      ? r.measured
                        ? r.measured * 0.7 + speed * 0.3
                        : speed
                      : r.measured,
                    calories:
                      r.calories +
                      (valid
                        ? activeCalories(speed, h, r.weight, r.assist)
                        : 0),
                  },
            );
            return;
          }
          offCourse = false;
          freeSample = undefined;
          const value = match.value;
          const meter = match.km + match.travel.km;
          const sideTrip = !!match.travel.name || match.pendingFinish;
          const finish = !sideTrip && value >= total - 0.08;
          const elapsed = sample ? (timestamp - sample.t) / 3600000 : 0;
          const speed =
            sample && elapsed > 0
              ? Math.abs(meter - sample.meter) / elapsed
              : 0;
          const valid =
            elapsed >= 1 / 120 &&
            elapsed <= 5 / 60 &&
            speed >= 2 &&
            speed <= 55;
          const pedaling =
            valid && sample && Math.min(sample.km, match.km) > 0.5;
          if (!sample || elapsed >= 1 / 120)
            sample = { km: match.km, t: timestamp, meter };
          set((r) => {
            if (
              !r.active ||
              (r.last && dayInJapan(timestamp) > dayInJapan(r.last))
            )
              return { ...r, active: false };
            const reachedLodging =
              !!r.overnight &&
              match.travel.name === r.overnight &&
              !!match.travel.arrivedAt;
            const arrived =
              reachedLodging ||
              (!sideTrip && !!r.dayGoal && value >= r.dayGoal - 0.08);
            const position = finish
              ? total
              : arrived
                ? Math.max(value, r.dayGoal)
                : value;
            const log = record(r.log, {
              t: timestamp,
              day: r.day,
              from: r.progress,
              to: position,
              speed: pedaling ? speed : 0,
              hours: elapsed,
              near,
            });
            return {
              ...r,
              log: reachedLodging
                ? sleep(log, r.overnight, r.day, timestamp)
                : log,
              travel: reachedLodging ? emptyTravel : match.travel,
              visits: match.visits,
              calories:
                r.calories +
                (pedaling
                  ? activeCalories(speed, elapsed, r.weight, r.assist)
                  : 0),
              last: timestamp,
              progress: position,
              active: !finish && !arrived,
              goal: r.goal <= value + 0.06 ? 0 : r.goal,
              measured: valid
                ? r.measured
                  ? r.measured * 0.7 + speed * 0.3
                  : speed
                : r.measured,
            };
          });
        },
        (err) => {
          if (err.code === 1)
            fail(
              "Location blocked. Allow location in your browser settings and start again.",
            );
          else if (alive)
            warn("Waiting for GPS. Move into the open for a better signal.");
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
      );
    };
    start();
    const resume = () => {
      if (!document.hidden) start();
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", resume);
      if (id !== undefined) navigator.geolocation.clearWatch(id);
    };
  }, [active, reverse]);
  const along = (km: number) => (reverse ? total - km : km);
  const route = reverse ? [...checkpoints].reverse() : checkpoints;
  const finish = route[route.length - 1],
    done = !ride.active && !ride.travel.name && progress === total;
  // Open the recap once, when the ride finishes on screen
  const [wasDone, setWasDone] = useState(done);
  const [recap, setRecap] = useState(false);
  if (done !== wasDone) {
    setWasDone(done);
    setRecap(done);
  }
  const upcoming = route.filter((c) => along(c.km) > progress + 0.06);
  const dayEnd =
    lodging ??
    (dayGoal ? (route.find((c) => along(c.km) === dayGoal) ?? finish) : finish);
  const dayName = dayEnd.km === 40.3 ? "Omishima" : dayEnd.name;
  const arrived = done || resting;
  const milestone =
    upcoming.find((c) => along(c.km) === goal) ?? upcoming[0] ?? finish;
  const first = planned[0];
  const nextStop =
    !rejoin &&
    !arrived &&
    first &&
    (!goal || first.start <= goal + 0.06 || first.current.name)
      ? first
      : undefined;
  const target = resting ? dayEnd : (nextStop?.stop ?? milestone);
  const isLodging = !!lodging && nextStop?.stop.name === lodging.name;
  const returning = !!nextStop?.current.returning;
  const remaining = rejoin
    ? (rejoin.distance ?? 0)
    : returning
      ? nextStop!.back
      : Math.max(0, along(target.km) - progress) + (nextStop?.outward ?? 0);
  const atStop = !returning && !!nextStop?.current.arrivedAt;
  const speed = measured || pace,
    minutes = (remaining / speed) * 60;
  const eta = arrived
    ? last
    : atStop
      ? nextStop!.current.arrivedAt
      : now + minutes * 60000;
  const end = lodging ?? at(dayEnd.km);
  const sunset = getTimes(
    new Date(arrived ? last : now),
    end.lat,
    end.lon,
    0,
    540,
  ).sunset!.getTime();
  const sky = skyAt(now, end.lat, end.lon);
  const extraTime = planned.reduce(
    (sum, p) => sum + p.wait + ((p.outward + p.back) * 60) / speed,
    0,
  );
  const finishTime = arrived
    ? last
    : now +
      60000 *
        ((remainingCourse(progress, reverse, along(dayEnd.km), rejoin) * 60) /
          speed +
          extraTime);
  const margin = (sunset - finishTime) / 60000;
  const buffer = (m: number) =>
    duration(m) + (m >= 0 ? " before sunset" : " after sunset");
  const visit = ride.visits.find((v) => v.name === modal);
  function remove(name: string) {
    return {
      visits: ride.visits.filter((v) => v.name !== name),
      travel: ride.travel.name === name ? emptyTravel : ride.travel,
    };
  }
  function plan(place: Place) {
    update({
      visits: [...ride.visits, { name: place.name, minutes: stay }],
      goal: 0,
      saved: Array.from(new Set([...saved, place.name])),
    });
    show("");
    go(0);
  }
  const selected = stops.find((s) => s.name === modal);
  const ordered = reverse ? [...stops].reverse() : stops;
  const cards =
    tab === 0
      ? ordered.filter((s) => along(s.km) >= progress - 0.25)
      : ordered.filter(
          (s) =>
            (tab !== 2 || saved.includes(s.name)) &&
            (s.name + " " + s.island + " " + s.type)
              .toLowerCase()
              .includes(search.toLowerCase().trim()) &&
            (filter === "All" || filter === s.type),
        );
  function save(name: string) {
    if (name === ride.overnight) return show("Daily finish");
    update({
      ...(saved.includes(name) ? remove(name) : {}),
      saved: saved.includes(name)
        ? saved.filter((v) => v !== name)
        : [...saved, name],
    });
  }
  function go(n: number) {
    view(n);
    choose("All");
    query("");
    window.scrollTo(0, 0);
  }
  function reset(flip = false) {
    setRejoin(null);
    set({
      ...initial,
      custom: ride.custom,
      saved,
      pace,
      weight,
      assist,
      reverse: flip ? !reverse : reverse,
    });
    warn("");
    show("");
  }
  const status =
    notice ||
    (active
      ? !last
        ? "Finding your location…"
        : now - last > 60000
          ? "Waiting for a fresh GPS fix • last update " + clock(last)
          : ""
      : "");
  return (
    <>
      <header>
        <div className="bar">
          <button className="logo" onClick={() => go(0)}>
            <span>
              <Bike size={26} strokeWidth={2.2} />
            </span>
            Kaido
          </button>
          <nav>
            {[Bike, Compass, Bookmark].map((Icon, i) => (
              <button
                key={i}
                className={tab === i ? "current" : ""}
                onClick={() => go(i)}
              >
                <Icon size={19} />
                {views[i]}
              </button>
            ))}
          </nav>
          <div className="tools">
            <Clock3 size={17} />
            {clock(now)} JST
            <button
              aria-label="Ride settings"
              onClick={() => show("Ride settings")}
            >
              <Settings2 size={21} />
            </button>
          </div>
        </div>
      </header>
      <main>
        {tab === 0 && (
          <>
            <div className="headline">
              <div>
                <h1>Shimanami Kaido</h1>
                <div className="direction">
                  {route[0].name}
                  <ArrowRight size={17} />
                  {finish.name}
                  <button
                    aria-label="Reverse route"
                    onClick={() =>
                      ride.started || progress || active
                        ? show("Reverse route?")
                        : reset(true)
                    }
                  >
                    <ArrowLeftRight size={16} />
                  </button>
                </div>
              </div>
              <button
                className="primary"
                onClick={() => {
                  if (done) return setRecap(true);
                  if (!ride.started && !active) return show("Plan your trip");
                  warn("");
                  if (!active && (newDate || resting)) {
                    update({
                      active: true,
                      day: day + 1,
                      dayGoal: 0,
                      overnight: "",
                      travel: emptyTravel,
                      goal: 0,
                      measured: 0,
                      last: 0,
                    });
                  } else update({ active: !active });
                }}
              >
                {done ? (
                  <Sparkles />
                ) : active ? (
                  <Pause fill="currentColor" />
                ) : (
                  <Navigation fill="currentColor" />
                )}
                {done
                  ? "See your wrapped"
                  : active
                    ? "Pause ride"
                    : resting || newDate
                      ? "Start day " + (day + 1)
                      : ride.started
                        ? "Resume ride"
                        : "Start ride"}
              </button>
            </div>
            {(ride.started || dayGoal > 0 || ride.visits.length > 0) && (
              <div className="tripbar">
                <span>
                  {done
                    ? "Trip complete"
                    : dayGoal
                      ? "Day " + day + " of " + (day + 1) + " · " + dayName
                      : day > 1
                        ? "Day " + day
                        : "1 day · " + finish.name}
                </span>
                <button onClick={() => show("Reset trip?")}>
                  <RotateCcw size={15} />
                  {done ? "New ride" : "Reset trip"}
                </button>
              </div>
            )}
            {(status || storageError) && (
              <p role="status" className="message">
                {status}{" "}
                {storageError &&
                  "Browser storage unavailable. Progress may be lost."}
              </p>
            )}
            <div className="dashboard">
              <section className="mapCard">
                <MapView
                  rejoin={rejoin}
                  km={along(progress)}
                  reverse={reverse}
                  target={target.km}
                  saved={saved}
                  stops={stops}
                  planned={planned.map((p) => p.stop)}
                  travel={
                    resting && lodging
                      ? {
                          name: lodging.name,
                          km: lodging.extra,
                          arrivedAt: last,
                        }
                      : ride.travel
                  }
                  open={(names) => {
                    if (names.length === 1) show(names[0]);
                    else {
                      groupStops(names);
                      show("Nearby stops");
                    }
                  }}
                  select={() => show("Route checkpoints")}
                />
                <div className="progress">
                  <div className="between">
                    <button onClick={() => show("Route checkpoints")}>
                      <b>
                        <Route size={18} />
                        Route progress <ChevronRight size={15} />
                      </b>
                    </button>
                    <span>
                      <strong>{progress.toFixed(1)}</strong> /{" "}
                      {total.toFixed(1)} km
                    </span>
                  </div>
                  <div className="rail">
                    <div style={{ width: (progress / total) * 100 + "%" }} />
                    {route.slice(1, -1).map((c) => (
                      <i
                        key={c.name}
                        className={along(c.km) <= progress ? "passed" : ""}
                        style={{ left: (along(c.km) / total) * 100 + "%" }}
                      />
                    ))}
                  </div>
                </div>
              </section>
              <div className="side">
                <section className="nextCard">
                  <div className="between">
                    <div className="caption">
                      <MapPin size={19} />
                      {rejoin
                        ? "Off route"
                        : done
                          ? "Ride complete"
                          : resting
                            ? "Day " + day + " complete"
                            : atStop
                              ? "At your stop"
                              : nextStop
                                ? "Planned stop"
                                : "Next destination"}
                    </div>
                    {active && !status && <small>● GPS live</small>}
                  </div>
                  <button
                    className="target"
                    disabled={arrived}
                    onClick={() => show("Next destination")}
                  >
                    {rejoin || returning ? "Return to route" : target.name}
                    {!arrived && <ChevronDown size={21} />}
                  </button>
                  <div className="metrics">
                    <div>
                      <strong>
                        {unavailable ? "—" : remaining.toFixed(1)} <em>km</em>
                      </strong>
                      <span>Distance left</span>
                    </div>
                    <div>
                      <strong>{unavailable ? "—" : clock(eta)}</strong>
                      <span>
                        {unavailable
                          ? "ETA unavailable"
                          : arrived || atStop
                            ? "Arrived"
                            : "ETA · " + duration(minutes)}
                      </span>
                    </div>
                  </div>
                  {rejoin && (
                    <div className="nextLinks recovery">
                      <span>
                        {unavailable
                          ? "Outside local road coverage"
                          : "Rejoin at km " + entryKm.toFixed(1)}
                      </span>
                      <a href={directions(rejoin.entry)} target="_blank">
                        Bike directions <ExternalLink size={14} />
                      </a>
                    </div>
                  )}
                  {nextStop && (
                    <div className="nextLinks">
                      <a
                        href={directions(
                          returning ? at(nextStop.stop.km) : nextStop.stop,
                        )}
                        target="_blank"
                      >
                        Directions <ExternalLink size={14} />
                      </a>
                      {isLodging ? (
                        <button onClick={() => show("Daily finish")}>
                          Overnight stop · Edit
                        </button>
                      ) : (
                        <>
                          <button onClick={() => show(nextStop.stop.name)}>
                            {returning
                              ? "Details"
                              : duration(nextStop.wait) + " stop · Edit"}
                          </button>
                          <button
                            onClick={() => {
                              if (!returning && nextStop.current.km > 0.1) {
                                update({
                                  travel: {
                                    ...nextStop.current,
                                    arrivedAt:
                                      nextStop.current.arrivedAt || now,
                                    returning: true,
                                  },
                                });
                              } else {
                                const endHere =
                                  progress >= (dayGoal || total) - 0.08 &&
                                  planned.length === 1;
                                update({
                                  ...remove(nextStop.stop.name),
                                  ...(endHere
                                    ? {
                                        active: false,
                                        progress: dayGoal || total,
                                        last: now,
                                      }
                                    : {}),
                                });
                              }
                            }}
                          >
                            {returning ? "Rejoined" : atStop ? "Done" : "Skip"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  <button
                    className="pace"
                    onClick={() => show("Ride settings")}
                  >
                    <Bike size={18} />
                    {measured ? "Pace" : "Plan"}{" "}
                    {speed.toFixed(1).replace(/\.0$/, "")} km/h
                    {assist !== "none" && (
                      <BatteryCharging size={17} aria-label="Electric assist" />
                    )}
                    <span className="energy">
                      <Flame size={16} />~{Math.round(calories)} kcal
                    </span>
                    <ChevronRight size={16} />
                  </button>
                </section>
                <section
                  className="sun"
                  style={
                    {
                      "--top": sky.colors.top,
                      "--mid": sky.colors.mid,
                      "--glow": sky.colors.glow,
                      "--sea": sky.colors.sea,
                    } as CSSProperties
                  }
                >
                  <SunScene
                    sky={sky}
                    sunrise={clock(sky.sunrise)}
                    sunset={clock(sunset)}
                  />
                  <div className="caption">
                    <Sunset size={21} />
                    Sunset
                  </div>
                  <div className="sunTime">
                    {clock(sunset)} <em>JST</em>
                  </div>
                  <div className="daylight">
                    {arrived
                      ? "Finished at " + clock(last)
                      : now > sunset
                        ? "Sun set " + duration((now - sunset) / 60000) + " ago"
                        : duration((sunset - now) / 60000) + " until sunset"}
                  </div>
                  <button
                    className="margin"
                    disabled={arrived}
                    onClick={() => show("Daily finish")}
                  >
                    <Flag size={16} />
                    <span>
                      Day {day} finish · {dayName}
                      {!arrived && <ChevronDown size={15} />}
                      <br />
                      {unavailable ? (
                        "Finish estimate unavailable"
                      ) : (
                        <>
                          {arrived ? "Arrived " : "ETA "}
                          {clock(finishTime)} ·{" "}
                          <strong className={margin < 0 ? "late" : ""}>
                            {buffer(margin)}
                          </strong>
                          {rejoin && (
                            <span>
                              Includes {duration(minutes)} to rejoin
                              {planned.length > 0
                                ? " and " + duration(extraTime) + " for stops"
                                : ""}
                            </span>
                          )}
                          {!rejoin && planned.length > 0 && !arrived && (
                            <span>
                              Includes {duration(extraTime)} for{" "}
                              {planned.length}{" "}
                              {planned.length === 1 ? "stop" : "stops"} &
                              detours
                            </span>
                          )}
                        </>
                      )}
                    </span>
                  </button>
                </section>
              </div>
            </div>
          </>
        )}
        <div className="between sectionTitle">
          <h2>{["Along the way", "Explore stops", "Saved stops"][tab]}</h2>
          {!!tab && (
            <button className="addMap" onClick={() => show("Import from Maps")}>
              <MapPin size={16} />
              Import link
            </button>
          )}
          {!tab && (
            <div className="actions">
              <button onClick={() => go(1)}>
                View all <ArrowRight size={17} />
              </button>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  aria-label={n === 1 ? "More stops" : "Previous stops"}
                  onClick={() =>
                    strip.current?.scrollBy({
                      left: n * (strip.current.clientWidth + 20) * 0.5,
                      behavior: "smooth",
                    })
                  }
                >
                  {n === 1 ? <ChevronRight /> : <ChevronLeft />}
                </button>
              ))}
            </div>
          )}
        </div>
        {!!tab && (
          <p className="tip">
            Bookmark a place to pin it. Open a pin to add a timed stop to your
            ride.
          </p>
        )}
        {!!tab && (
          <input
            className="search"
            type="search"
            placeholder="Find a stop or island"
            aria-label="Find a stop or island"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
        )}
        {!!tab && (
          <div className="filters">
            {["All", "Scenic", "Food", "Culture"].map((t) => (
              <button
                className={filter === t ? "on" : ""}
                key={t}
                onClick={() => choose(t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        <div ref={strip} className={tab ? "cards grid" : "cards"}>
          {cards.map((s) => {
            const Icon =
              s.type === "Food"
                ? Utensils
                : s.type === "Culture"
                  ? Landmark
                  : Camera;
            return (
              <article key={s.name}>
                <button className="stop" onClick={() => show(s.name)}>
                  {s.photo ? (
                    <div
                      className="photo"
                      style={{ backgroundImage: "url(/" + s.photo + ".webp)" }}
                    >
                      <span>
                        <Icon size={14} />
                        {s.type}
                      </span>
                    </div>
                  ) : (
                    <div className="photo personal">
                      {s.source < 0 ? <MapPin size={32} /> : <Icon size={32} />}
                    </div>
                  )}
                  <h3>{s.name}</h3>
                  <p>
                    {s.island} · {Math.round(along(s.km))} km mark
                    {ride.visits.some((v) => v.name === s.name) && (
                      <b className="included"> · Planned</b>
                    )}
                  </p>
                </button>
                <button
                  className="save"
                  aria-label={"Save " + s.name}
                  aria-pressed={saved.includes(s.name)}
                  onClick={() => save(s.name)}
                >
                  <Bookmark
                    size={18}
                    fill={saved.includes(s.name) ? "currentColor" : "none"}
                  />
                </button>
              </article>
            );
          })}
        </div>
        {!cards.length && (
          <p className="empty">
            {!tab
              ? "You’ve passed the last suggested stop."
              : search || tab === 1
                ? "No matching stops."
                : saved.length
                  ? "No stops in this category."
                  : "Bookmark a stop in Explore to find it here."}
          </p>
        )}
      </main>
      {recap && done && (
        <Wrapped
          summary={summarize(ride)}
          reverse={reverse}
          stops={stops}
          close={() => setRecap(false)}
        />
      )}
      <dialog
        ref={dialog}
        onCancel={() => show("")}
        onClick={(e) => {
          if (e.target === dialog.current) show("");
        }}
      >
        <div className="sheet">
          <div className="between">
            <h2>{modal}</h2>
            <button
              className="close"
              aria-label="Close"
              onClick={() => show("")}
            >
              <X />
            </button>
          </div>
          {modal === "Plan your trip" ? (
            <TripSetup
              reverse={reverse}
              initialPin={ride.overnight}
              dayGoal={dayGoal}
              places={stops}
              saved={saved}
              add={(pin) =>
                update({
                  custom: [...ride.custom, pin],
                  saved: [...saved, pin.name],
                })
              }
              visits={ride.visits}
              pace={pace}
              start={(goalKm, overnight, visits) => {
                setRejoin(null);
                warn("");
                update({
                  started: true,
                  active: true,
                  log: { ...emptyLog, full: true },
                  dayGoal: goalKm,
                  overnight,
                  goal: goalKm && goal > goalKm ? 0 : goal,
                  visits,
                  saved: Array.from(
                    new Set([
                      ...saved,
                      ...visits.map((v) => v.name),
                      ...(overnight ? [overnight] : []),
                    ]),
                  ),
                });
                show("");
              }}
            />
          ) : modal === "Import from Maps" ? (
            <Import
              places={stops}
              add={({ name, lat, lon }) => {
                update({
                  custom: [...ride.custom, { name, lat, lon }],
                  saved: [...saved, name],
                });
                show(name);
              }}
            />
          ) : selected ? (
            <>
              {selected.photo && (
                <div
                  className="detail"
                  style={{
                    backgroundImage: "url(/" + selected.photo + ".webp)",
                  }}
                />
              )}
              {selected.credit && (
                <small style={{ display: "block", marginBottom: 12 }}>
                  Photo:{" "}
                  <a target="_blank" href={selected.credit.page}>
                    {selected.credit.author}
                  </a>
                  {" · "}
                  {selected.credit.terms ? (
                    <a target="_blank" href={selected.credit.terms}>
                      {selected.credit.license}
                    </a>
                  ) : (
                    selected.credit.license
                  )}
                  {" · cropped"}
                </small>
              )}
              <b>
                {selected.island} · {selected.type}
              </b>
              <p>{selected.info}</p>
              {selected.source >= 0 && (
                <a
                  target="_blank"
                  href={selected.link ?? sources[selected.source][1]}
                >
                  {selected.link
                    ? "Guide · " +
                      new URL(selected.link).hostname.replace("www.", "")
                    : "Photo & guide · " + sources[selected.source][0]}{" "}
                  <ExternalLink size={14} />
                </a>
              )}
              {selected.name === ride.overnight ? (
                <p>Your overnight finish for day 1.</p>
              ) : (
                <>
                  <div className="estimate">
                    <b>
                      At km {along(selected.km).toFixed(1)} · +
                      {(selected.extra * 2).toFixed(1)} km round trip
                    </b>
                    <label className="setting">
                      Time at stop
                      <select
                        value={visit?.minutes ?? stay}
                        onChange={(e) => {
                          const minutes = Number(e.target.value);
                          if (visit)
                            update({
                              visits: ride.visits.map((v) =>
                                v === visit ? { ...v, minutes } : v,
                              ),
                            });
                          else setStay(minutes);
                        }}
                      >
                        {[0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180].map(
                          (min) => (
                            <option key={min} value={min}>
                              {duration(min)}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                    {unavailable
                      ? "Finish estimate unavailable outside local road coverage."
                      : arrived
                        ? "Start a new day to plan your next stop."
                        : along(selected.km) < entryKm - 0.18
                          ? "This stop is behind you."
                          : along(selected.km) > along(dayEnd.km) + 0.02
                            ? "Beyond today’s finish. This won’t affect today’s ETA."
                            : (() => {
                                const cost = visit
                                  ? 0
                                  : stay + (selected.extra * 120) / speed;
                                return (
                                  <div
                                    className={
                                      margin - cost >= 0 ? "early" : "late"
                                    }
                                  >
                                    {dayName} ETA{" "}
                                    {clock(finishTime + cost * 60000)} ·{" "}
                                    {buffer(margin - cost)}
                                  </div>
                                );
                              })()}
                  </div>
                  {visit ? (
                    <button
                      className="routeAction"
                      onClick={() => update(remove(selected.name))}
                    >
                      Remove from ride
                    </button>
                  ) : (
                    !arrived &&
                    along(selected.km) >= entryKm - 0.18 && (
                      <button
                        className="routeAction"
                        onClick={() => plan(selected)}
                      >
                        {along(selected.km) > along(dayEnd.km) + 0.02
                          ? "Add to later leg"
                          : "Add to ride"}
                      </button>
                    )
                  )}
                </>
              )}
              <div className="links">
                {selected.name !== ride.overnight && (
                  <button onClick={() => save(selected.name)}>
                    {saved.includes(selected.name) ? "Unsave" : "Save stop"}
                  </button>
                )}
                <a
                  className="primary"
                  href={directions(selected)}
                  target="_blank"
                >
                  Bike directions <ExternalLink size={16} />
                </a>
              </div>
              {selected.name !== ride.overnight && selected.source < 0 && (
                <button
                  className="danger"
                  onClick={() => {
                    update({
                      ...remove(selected.name),
                      custom: ride.custom.filter(
                        (c) => c.name !== selected.name,
                      ),
                      saved: saved.filter((n) => n !== selected.name),
                    });
                    show("");
                  }}
                >
                  Delete imported pin
                </button>
              )}
            </>
          ) : modal === "Ride settings" ? (
            <>
              <label className="setting">
                Bike assistance
                <select
                  value={assist}
                  onChange={(e) => update({ assist: e.target.value as Assist })}
                >
                  <option value="none">Standard bike</option>
                  <option value="light">E-bike · light</option>
                  <option value="high">E-bike · high</option>
                </select>
              </label>
              <label className="setting">
                Rider weight (kg)
                <input
                  type="number"
                  min="20"
                  max="300"
                  defaultValue={weight}
                  onChange={(e) => {
                    const value = e.target.valueAsNumber;
                    if (value >= 20 && value <= 300) update({ weight: value });
                  }}
                  onBlur={(e) => (e.target.value = String(weight))}
                />
              </label>
              <p>
                ~{Math.round(calories)} active kcal this trip. Estimates use GPS
                moving time, weight and{" "}
                <a target="_blank" href="https://pacompendium.com/bicycling/">
                  cycling METs
                </a>
                . Settings apply to future movement. Long GPS gaps are excluded.
              </p>
              <p>
                Planning speed · <b>{pace} km/h</b>
              </p>
              <input
                type="range"
                aria-label="Planning speed"
                min={5}
                max={35}
                value={pace}
                onChange={(e) => update({ pace: +e.target.value, measured: 0 })}
              />
              <p>
                After 30 seconds of movement, GPS pace updates your estimates.
                Adjust the slider to use a new starting speed. Finish estimates
                include planned stops and separate round trips from the main
                route. Allow extra time for hills, ferry waits and unmapped
                paths. The route ends at Sunrise Itoyama in Imabari, before the
                station.
              </p>
              <p>
                Keep this page open for live GPS. Your ride and bookmarks stay
                in this browser. Returning restores your last progress and
                reconnects if active.
              </p>
              <a
                href="https://setouchivelo.jp/en/route/route-349/"
                target="_blank"
              >
                Route · Setouchi Vélo <ExternalLink size={14} />
              </a>
              <p>
                Follow the blue cycle line and take the ferry between Onomichi
                and Mukaishima. Map distances are approximate.
              </p>
              <button className="danger" onClick={() => show("Reset trip?")}>
                Reset trip
              </button>
            </>
          ) : modal === "Nearby stops" ? (
            <>
              {group.map((name) => (
                <button className="row" key={name} onClick={() => show(name)}>
                  {name}
                  {ride.visits.some((v) => v.name === name) ? (
                    <b className="included"> · Planned</b>
                  ) : (
                    saved.includes(name) && (
                      <b className="included"> · Saved</b>
                    )
                  )}
                  <span>{stops.find((p) => p.name === name)?.type}</span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </>
          ) : modal === "Daily finish" ? (
            <>
              <p>
                Where will you finish day {day}?{" "}
                {reverse
                  ? "The route starts at Sunrise Itoyama."
                  : "Imabari finishes at Sunrise Itoyama, before the station."}{" "}
                Sunset and finish time follow this checkpoint. GPS pauses when
                you arrive. Start the next day to continue.
              </p>
              {day === 1 &&
                stops
                  .filter(
                    (p) =>
                      saved.includes(p.name) &&
                      along(p.km) > progress + 0.06 &&
                      along(p.km) < total - 0.1,
                  )
                  .map((p) => (
                    <button
                      key={p.name}
                      className="row"
                      onClick={() => {
                        update({
                          overnight: p.name,
                          dayGoal: along(p.km),
                          visits: ride.visits.filter((v) => v.name !== p.name),
                          goal: 0,
                          travel: emptyTravel,
                        });
                        show("");
                      }}
                    >
                      <Bookmark size={16} />
                      {p.name}
                      <span>
                        {(along(p.km) - progress + p.extra).toFixed(1)} km
                      </span>
                    </button>
                  ))}
              {upcoming.map((c) => (
                <button
                  key={c.name}
                  className="row"
                  onClick={() => {
                    update({
                      dayGoal: c === finish ? 0 : along(c.km),
                      overnight: "",
                      travel:
                        ride.overnight === ride.travel.name
                          ? emptyTravel
                          : ride.travel,
                      goal: goal > along(c.km) ? 0 : goal,
                    });
                    show("");
                  }}
                >
                  {c.km === 40.3 ? "Omishima · Tatara Park" : c.name}
                  {dayEnd === c && <Check size={16} />}
                  <span>{(along(c.km) - progress).toFixed(1)} km</span>
                </button>
              ))}
            </>
          ) : modal.endsWith("?") ? (
            <>
              <p>
                This stops GPS and clears your progress, daily finish, planned
                visits, calories and ride stats
                {done ? ", including your wrapped" : ""}. Your bookmarks, imported places and rider
                settings will stay.
              </p>
              <button
                className="primary confirmReset"
                onClick={() => reset(modal.startsWith("Reverse"))}
              >
                {modal.slice(0, -1)}
              </button>{" "}
              <button className="back" onClick={() => show("")}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <p>
                Planned stops come first. Choose an earlier milestone to track
                it on the way. Distances are from the route start.
              </p>
              {!arrived && (
                <button
                  className="row daily"
                  onClick={() => show("Daily finish")}
                >
                  <Flag size={16} />
                  Daily finish · {dayName}
                  <ChevronRight size={16} />
                </button>
              )}
              {planned.map((p) => (
                <button
                  key={p.stop.name}
                  className="row daily"
                  onClick={() => show(p.stop.name)}
                >
                  <Bookmark size={15} />
                  {p.stop.name}
                  <span>{duration(p.wait)}</span>
                </button>
              ))}
              {(modal === "Next destination" ? upcoming : route).map((c) => (
                <button
                  key={c.name}
                  className="row"
                  disabled={
                    resting ||
                    !upcoming.includes(c) ||
                    along(c.km) > along(dayEnd.km)
                  }
                  onClick={() => {
                    update({ goal: along(c.km) });
                    show("");
                  }}
                >
                  {c === finish && !reverse
                    ? "Imabari · Sunrise Itoyama"
                    : c.name}
                  {target === c && <Check size={17} />}
                  <span>{along(c.km).toFixed(1)} km</span>
                </button>
              ))}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
