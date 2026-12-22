import { useState, useRef, useEffect, type PointerEvent } from "react";
import {
  Maximize,
  Minimize,
  Plus,
  Minus,
  X,
  LocateFixed,
  Flag,
  Bookmark,
  Camera,
  Landmark,
  Utensils,
} from "lucide-react";
import { track, at, checkpoints, total, project } from "./course";
import type { Place } from "./places";
import type { Rejoin } from "./rejoin";
import type { Travel } from "./itinerary";
const path = track.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ");
const icons: Record<string, typeof Camera> = {
  Food: Utensils,
  Culture: Landmark,
};
const labels: [string, number, number, number][] = [
  ["Mukaishima", 5, -39, -24],
  ["Innoshima", 17, 36, 24],
  ["Ikuchijima", 30, -14, -20],
  ["Omishima", 41, -38, -18],
  ["Hakatajima", 48, 38, 2],
  ["Oshima", 56, 19, 22],
];
export default function MapView({
  km,
  rejoin,
  reverse,
  target,
  select,
  saved,
  stops,
  planned,
  travel,
  open,
}: {
  km: number;
  rejoin: Rejoin | null;
  reverse: boolean;
  target: number;
  select: () => void;
  saved: string[];
  stops: Place[];
  planned: Place[];
  travel: Travel;
  open: (names: string[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, size] = useState(680),
    [full, expand] = useState(false),
    [zoom, scale] = useState(1),
    // Map coordinates at the middle of the view, so resizing keeps its place
    [center, move] = useState([0, 0]);
  const gesture = useRef({
    fingers: new Map<number, number[]>(),
    moved: false,
    zoom: 1,
    center: [0, 0],
    from: { zoom: 1, center: [0, 0], x: 0, y: 0, gap: 0 },
  });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) =>
      size(
        Math.min(e.contentRect.width / 6.6, e.contentRect.height / 3.1) * 6.6,
      ),
    );
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!full) return;
    const back = (e: KeyboardEvent) => {
      // Escape closes an open stop first, then the map
      if (e.key !== "Escape" || document.querySelector("dialog[open]"))
        return;
      expand(false);
      scale(1);
      move([0, 0]);
    };
    document.addEventListener("keydown", back);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", back);
      document.body.style.overflow = "";
    };
  }, [full]);
  const s = (width / 5050) * zoom;
  // A phone needs more zoom to pull neighbouring stops apart
  const closest = width < 600 ? 16 : 8;
  const place = (k: number) => ({ left: at(k).x * s, top: at(k).y * s });
  const legPosition = planned
    .find((p) => p.name === travel.name)
    ?.leg.find((p) => p.km >= travel.km);
  const current = rejoin
    ? project(rejoin.position.lat, rejoin.position.lon)
    : legPosition
      ? project(legPosition.lat, legPosition.lon)
      : at(km);
  const pins: { left: number; top: number; names: string[] }[] = [];
  // The small map keeps to bookmarks. Expanded, it offers every stop. Bookmarks
  // go first, so they keep their own pins and other stops gather around them
  const isSaved = (stop: Place) => saved.includes(stop.name);
  const shown = [
    ...stops.filter(isSaved),
    ...(full ? stops.filter((stop) => !isSaved(stop)) : []),
  ];
  for (const stop of shown) {
    const actual = project(stop.lat, stop.lon);
    const point = { left: actual.x * s, top: actual.y * s };
    const close = pins.find(
      (pin) => Math.hypot(pin.left - point.left, pin.top - point.top) < 38,
    );
    if (close) close.names.push(stop.name);
    else pins.push({ ...point, names: [stop.name] });
  }
  function change(z: number) {
    scale(z);
    if (z === 1) move([0, 0]);
  }
  // Zoom until a group splits. List it if its stops are too close for that
  function press(names: string[]) {
    const points = stops
      .filter((p) => names.includes(p.name))
      .map((p) => project(p.lat, p.lon));
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys),
      w = Math.max(...xs) - x,
      h = Math.max(...ys) - y;
    const unit = width / 5050,
      box = ref.current!;
    const z = Math.min(
      closest,
      (box.clientWidth - 110) / (w * unit),
      (box.clientHeight - 260) / (h * unit),
    );
    if (!full || z < zoom * 1.2 || Math.hypot(w, h) * unit * z < 60) {
      open(names);
      return;
    }
    scale(z);
    move([x + w / 2, y + h / 2]);
  }
  // Midpoint of the fingers, measured from the middle of the map
  function touch() {
    const [a, b = a] = [...gesture.current.fingers.values()];
    const box = ref.current!.getBoundingClientRect();
    return {
      x: (a[0] + b[0]) / 2 - box.left - box.width / 2,
      y: (a[1] + b[1]) / 2 - box.top - box.height / 2,
      gap: Math.hypot(a[0] - b[0], a[1] - b[1]),
    };
  }
  function anchor() {
    const g = gesture.current;
    if (g.fingers.size)
      g.from = { zoom: g.zoom, center: g.center, ...touch() };
  }
  function lift(e: PointerEvent) {
    if (gesture.current.fingers.delete(e.pointerId)) anchor();
  }
  return (
    <div className={"map " + (full ? "full" : "")} ref={ref}>
      <div
        className="terrain"
        style={{ touchAction: full || zoom > 1 ? "none" : "pan-y" }}
        onPointerDown={(e) => {
          const g = gesture.current;
          // A first finger means no others are down. Forget any whose lift was
          // missed, or every later swipe would count as a pinch
          if (e.isPrimary) g.fingers.clear();
          if ((zoom === 1 && !full) || g.fingers.size > 1) return;
          if (!g.fingers.size)
            Object.assign(g, { zoom, center, moved: false });
          g.fingers.set(e.pointerId, [e.clientX, e.clientY]);
          if (g.fingers.size > 1) {
            g.moved = true;
            // Pins merge while pinching. Hold the fingers on the map itself, as
            // a pin removed under one would take its lift event with it
            for (const id of g.fingers.keys()) {
              try {
                e.currentTarget.setPointerCapture(id);
              } catch {
                g.fingers.delete(id);
              }
            }
          }
          anchor();
        }}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (!g.fingers.has(e.pointerId)) return;
          g.fingers.set(e.pointerId, [e.clientX, e.clientY]);
          const { from } = g,
            now = touch();
          // A drag can start on a stop. Holding still counts as a tap
          if (!g.moved && Math.hypot(now.x - from.x, now.y - from.y) < 6)
            return;
          g.moved = true;
          if (!e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.setPointerCapture(e.pointerId);
          const unit = width / 5050,
            limit = full ? 2200 : 1900;
          g.zoom = from.gap
            ? Math.min(
                closest,
                Math.max(1, (from.zoom * now.gap) / from.gap),
              )
            : from.zoom;
          g.center = [now.x, now.y].map((n, i) => {
            const start = i ? from.y : from.x;
            const c =
              from.center[i] +
              start / (unit * from.zoom) -
              n / (unit * g.zoom);
            return Math.min(limit, Math.max(-limit, c));
          });
          scale(g.zoom);
          move(g.center);
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) lift(e);
        }}
      >
        <div
          className="origin"
          style={{
            transform: "translate(" + -center[0] * s + "px," + -center[1] * s + "px)",
          }}
        >
          <div
            className="land"
            style={{ width: s * 10000, height: s * 10000 }}
          />
          <svg
            className="line"
            width={s * 10000}
            height={s * 10000}
            viewBox="-5000 -5000 10000 10000"
          >
            {["white", "#1965f6"].map((c, i) => (
              <polyline
                key={c}
                points={path}
                fill="none"
                stroke={c}
                strokeWidth={i ? 4 : 7}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {planned.map((stop) => (
              <polyline
                key={stop.name}
                points={stop.leg
                  .map((p) => {
                    const a = project(p.lat, p.lon);
                    return a.x + "," + a.y;
                  })
                  .join(" ")}
                stroke="#9235be"
                strokeWidth={3}
                strokeDasharray="5 3"
                strokeLinejoin="round"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {!!rejoin?.leg.length && (
              <polyline
                points={rejoin.leg
                  .map((p) => {
                    const { x, y } = project(p.lat, p.lon);
                    return x + "," + y;
                  })
                  .join(" ")}
                stroke="#ce500c"
                strokeWidth={4}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          {labels.map(([name, k, x, y]) => (
            <span
              className="island"
              key={name}
              style={{
                ...place(k),
                visibility: pins.some(
                  (pin) =>
                    Math.abs(
                      pin.left -
                        place(k).left -
                        x * (width < 420 ? 0.82 : 1.18),
                    ) < 48 &&
                    Math.abs(
                      pin.top -
                        21 -
                        place(k).top -
                        y * (width < 420 ? 0.8 : 1.1),
                    ) < 22,
                )
                  ? "hidden"
                  : "visible",
                marginLeft: x * (width < 420 ? 0.82 : 1.18),
                marginTop: y * (width < 420 ? 0.8 : 1.1),
              }}
            >
              {name}
            </span>
          ))}
          <span className="sea">Seto Inland Sea</span>
          {checkpoints.slice(1, -1).map((c) => (
            <i
              key={c.name}
              className={"marker " + (c.km === target ? "next" : "")}
              style={place(c.km)}
            />
          ))}
          {[0, total].map((k) => (
            <div className="end" key={k} style={place(k)}>
              <span className={k ? "below" : ""}>
                {k === (reverse ? 0 : total) && (
                  <Flag size={13} fill="currentColor" />
                )}
                {k ? "Imabari" : "Onomichi"}
              </span>
            </div>
          ))}
          {rejoin && <i className="marker entry" style={place(rejoin.km)} />}
          <div
            className="position"
            style={{ left: current.x * s, top: current.y * s }}
          />
          {pins.map(({ names, left, top }) => {
            const mine = names.filter((n) => saved.includes(n)).length;
            const kept = mine > 0;
            const count = mine || names.length;
            const Icon = kept
              ? Bookmark
              : (icons[stops.find((p) => p.name === names[0])!.type] ?? Camera);
            return (
              <button
                type="button"
                key={names[0]}
                aria-label={(kept ? "Saved · " : "Stop · ") + names.join(", ")}
                className={
                  planned.some((p) => names.includes(p.name))
                    ? "pin routed"
                    : kept
                      ? "pin"
                      : "pin idea"
                }
                style={{ left, top }}
                onClick={(e) => {
                  // detail is 0 for keyboard presses, which follow no drag
                  if (!e.detail || !gesture.current.moved) press(names);
                }}
              >
                {count > 1 ? (
                  count
                ) : (
                  <Icon fill={kept ? "currentColor" : "none"} size={15} />
                )}
                {kept && names.length > mine && (
                  <small>+{names.length - mine}</small>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="zoom">
        <button
          disabled={zoom >= closest}
          aria-label="Zoom in"
          onClick={() => change(Math.min(closest, zoom * 2))}
        >
          <Plus />
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => change(Math.max(1, zoom / 2))}
        >
          <Minus />
        </button>
      </div>
      <button
        className="expand"
        aria-label={full ? "Close map" : "Expand map"}
        onClick={() => {
          expand(!full);
          change(1);
        }}
      >
        {full ? (
          <>
            <Minimize />
            <X />
            <span>Close</span>
          </>
        ) : (
          <Maximize />
        )}
      </button>
      <button
        className="locate"
        aria-label={
          zoom !== 1
            ? "Show full route"
            : rejoin?.leg.length
              ? "Zoom to return route"
              : "Center on route position"
        }
        onClick={() => {
          if (zoom !== 1) {
            change(1);
            return;
          }
          if (rejoin?.leg.length) {
            const points = rejoin.leg.map((p) => project(p.lat, p.lon));
            const xs = points.map((p) => p.x),
              ys = points.map((p) => p.y);
            const x = Math.min(...xs),
              y = Math.min(...ys),
              w = Math.max(...xs) - x,
              h = Math.max(...ys) - y;
            const z = Math.max(
              1,
              Math.min(
                8,
                (ref.current!.clientWidth - 100) / (w * s),
                (ref.current!.clientHeight - 80) / (h * s),
              ),
            );
            if (z === 1) return;
            scale(z);
            move([x + w / 2, y + h / 2]);
          } else {
            const focus = rejoin ? at(rejoin.km) : current;
            scale(2);
            move([focus.x, focus.y]);
          }
        }}
      >
        <LocateFixed />
      </button>
      <button
        className="routeButton"
        onClick={() => {
          expand(false);
          change(1);
          select();
        }}
      >
        Checkpoints
      </button>
      <a
        className="credit"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
      >
        © OpenStreetMap · OpenFreeMap
      </a>
    </div>
  );
}
