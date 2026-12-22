import { useState, useRef, useEffect } from "react";
import {
  Maximize,
  Minimize,
  Plus,
  Minus,
  LocateFixed,
  Flag,
  Bookmark,
} from "lucide-react";
import { track, at, checkpoints, total, project } from "./course";
import type { Place } from "./places";
import type { Rejoin } from "./rejoin";
import type { Travel } from "./itinerary";
const path = track.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ");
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
    [offset, move] = useState([0, 0]);
  const drag = useRef<number[]>([]);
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
      if (e.key === "Escape") expand(false);
    };
    document.addEventListener("keydown", back);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", back);
      document.body.style.overflow = "";
    };
  }, [full]);
  const s = (width / 5050) * zoom;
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
  for (const stop of stops) {
    if (!saved.includes(stop.name)) continue;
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
    move(z === 1 ? [0, 0] : offset.map((n) => (n * z) / zoom));
  }
  return (
    <div className={"map " + (full ? "full" : "")} ref={ref}>
      <div
        className="terrain"
        style={{ touchAction: zoom > 1 ? "none" : "pan-y" }}
        onPointerDown={(e) => {
          if (zoom === 1) return;
          drag.current = [e.clientX - offset[0], e.clientY - offset[1]];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current.length) return;
          const bound = (v: number) =>
            Math.min(1900 * s, Math.max(-1900 * s, v));
          move([
            bound(e.clientX - drag.current[0]),
            bound(e.clientY - drag.current[1]),
          ]);
        }}
        onLostPointerCapture={() => (drag.current = [])}
      >
        <div
          className="origin"
          style={{
            transform: "translate(" + offset[0] + "px," + offset[1] + "px)",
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
          {pins.map(({ names, left, top }) => (
            <button
              type="button"
              key={names[0]}
              aria-label={"Saved · " + names.join(", ")}
              className={
                planned.some((p) => names.includes(p.name))
                  ? "pin routed"
                  : "pin"
              }
              style={{ left, top }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => open(names)}
            >
              {names.length > 1 ? (
                names.length
              ) : (
                <Bookmark fill="currentColor" size={15} />
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="zoom">
        <button
          disabled={zoom >= 8}
          aria-label="Zoom in"
          onClick={() => change(Math.min(8, zoom * 2))}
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
        {full ? <Minimize /> : <Maximize />}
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
            move([-(x + w / 2) * s * z, -(y + h / 2) * s * z]);
          } else {
            const focus = rejoin ? at(rejoin.km) : current;
            scale(2);
            move([-focus.x * s * 2, -focus.y * s * 2]);
          }
        }}
      >
        <LocateFixed />
      </button>
      <button
        className="routeButton"
        onClick={() => {
          expand(false);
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
