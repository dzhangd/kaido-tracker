import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ChevronLeft, Moon, Share2, X } from "lucide-react";
import { at, checkpoints, total, track } from "./course";
import type { Place } from "./places";
import { skyColors } from "./sky";
import type { Summary } from "./stats";

// The recap runs from sunrise to dusk, one step of sky per slide
const heights = [3, 9, 20, 30, 16, 7, 0, -6];
const xs = track.map((p) => p.x),
  ys = track.map((p) => p.y);
const left = Math.min(...xs),
  top = Math.min(...ys),
  wide = Math.max(...xs) - left,
  tall = Math.max(...ys) - top;
const scale = 320 / Math.max(wide, tall * 1.6);
const spot = (p: { x: number; y: number }) => ({
  x: 20 + (320 - wide * scale) / 2 + (p.x - left) * scale,
  y: 20 + (p.y - top) * scale,
});
const box = 40 + tall * scale;
const line = track.map(spot);

const time = (t: number) =>
  new Date(t).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
  });
const calendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tokyo",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const date = (t: number) => calendar.format(t);
const length = (hours: number) => {
  const m = Math.round(hours * 60);
  return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + " min";
};
const gap = (min: number) => length(Math.abs(min) / 60);

function facts(s: Summary) {
  const list: [string, string][] = [
    [total.toFixed(1) + " km", "route"],
    [String(s.dayCount), s.dayCount === 1 ? "day" : "days"],
  ];
  if (s.recorded) list.push([
      length(s.hours),
      "riding time" + (s.since ? " from km " + s.since.toFixed(0) : ""),
    ]);
  if (s.calories) list.push(["~" + s.calories.toLocaleString("en"), "kcal"]);
  if (s.visited.length)
    list.push([
      String(s.visited.length),
      s.visited.length === 1 ? "stop" : "stops",
    ]);
  list.push([time(s.finish), "finish"]);
  return list;
}

async function picture(s: Summary, from: string, to: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext("2d")!;
  const family = '"Manrope Variable", sans-serif';
  await Promise.all(
    [600, 800].map((w) => document.fonts.load(w + " 40px " + family)),
  ).catch(() => {});
  const colors = skyColors(-1);
  const sky = c.createLinearGradient(0, 0, 0, 1920);
  sky.addColorStop(0, colors.top);
  sky.addColorStop(0.7, colors.mid);
  sky.addColorStop(1, colors.sea);
  c.fillStyle = sky;
  c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = "white";
  const text = (value: string, x: number, y: number, size: number, w = 800) => {
    c.font = w + " " + size + "px " + family;
    c.fillText(value, x, y, 1080 - x - 60);
  };
  text("Shimanami Kaido", 90, 200, 52, 600);
  text(s.title, 90, 330, 112);
  text(from + " to " + to, 90, 410, 42, 600);
  text(date(s.finish), 90, 470, 42, 600);
  c.lineWidth = 6;
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = colors.sun;
  c.beginPath();
  line.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p.x * 3, 560 + p.y * 3));
  c.stroke();
  for (const p of [line[0], line[line.length - 1]]) {
    c.beginPath();
    c.arc(p.x * 3, 560 + p.y * 3, 14, 0, 7);
    c.fill();
  }
  facts(s).forEach(([value, label], i) => {
    const x = 90 + (i % 2) * 480,
      y = 1370 + Math.floor(i / 2) * 170;
    text(value, x, y, 76);
    text(label, x, y + 52, 38, 600);
  });
  return new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
}

export default function Wrapped({
  summary: s,
  reverse,
  stops,
  close,
}: {
  summary: Summary;
  reverse: boolean;
  stops: Place[];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, turn] = useState(0);
  const [note, tell] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    el?.focus();
    return () => el?.close();
  }, []);
  const ends = [checkpoints[0].name, checkpoints[checkpoints.length - 1].name];
  if (reverse) ends.reverse();
  const partial = s.since
    ? "Recorded from km " + s.since.toFixed(1) + " onward."
    : "";
  const visited = s.visited.map((name) => ({
    name,
    photo: stops.find((p) => p.name === name)?.photo,
    island: stops.find((p) => p.name === name)?.island,
    night: s.overnight.includes(name),
  }));

  const slides = [
    <div key="intro">
      <h2>
        {ends[0]} to {ends[1]}.
        <br />
        You rode it.
      </h2>
      <p>
        {s.began && s.span > 1
          ? calendar.formatRange(s.began, s.finish)
          : date(s.finish)}
      </p>
    </div>,
    <div key="distance">
      <p>The whole Shimanami Kaido</p>
      <strong className="huge">
        {total.toFixed(1)} <em>km</em>
      </strong>
      <p>Across six islands and six bridges, sea to sea.</p>
    </div>,
    s.dayCount > 1 && (
      <div key="days">
        <h2>{s.dayCount} days on the road</h2>
        <ul className="wrappedDays">
          {s.days.map((d) => (
            <li key={d.day}>
              <b>Day {d.day}</b>
              <span>
                {(d.to - d.from).toFixed(1)} km · {time(d.start)} to{" "}
                {time(d.end)}
              </span>
              <i>
                <i
                  style={{
                    left: (d.from / total) * 100 + "%",
                    width: ((d.to - d.from) / total) * 100 + "%",
                  }}
                />
              </i>
            </li>
          ))}
        </ul>
        {partial && <p>{partial}</p>}
      </div>
    ),
    s.recorded && (
      <div key="riding">
        <p>Time in the saddle</p>
        <strong className="huge">{length(s.hours)}</strong>
        <dl>
          <div>
            <dt>Average</dt>
            <dd>
              {s.average.toFixed(1)} <em>km/h</em>
            </dd>
          </div>
          <div>
            <dt>Fastest stretch</dt>
            <dd>
              {s.top.toFixed(1)} <em>km/h</em>
            </dd>
          </div>
        </dl>
        <p className="fine">
          Counts riding while Kaido had a GPS signal and was open. {partial}
        </p>
      </div>
    ),
    s.calories > 0 && (
      <div key="energy">
        <p>You burned about</p>
        <strong className="huge">
          {s.calories.toLocaleString("en")} <em>kcal</em>
        </strong>
        {s.calories >= 180 && (
          <p>
            Roughly {Math.round(s.calories / 180)} onigiri, at 180 kcal each.
          </p>
        )}
      </div>
    ),
    visited.length > 0 && (
      <div key="stops">
        <h2>
          {visited.length === 1
            ? "One place made you stop"
            : visited.length + " places made you stop"}
        </h2>
        <ul className="wrappedStops">
          {visited.slice(0, 5).map((v) => (
            <li key={v.name}>
              <span
                style={
                  v.photo
                    ? { backgroundImage: "url(/" + v.photo + ".webp)" }
                    : undefined
                }
              />
              <div>
                <b>{v.name}</b>
                {v.night ? (
                  <small>
                    <Moon size={12} /> Overnight
                  </small>
                ) : (
                  <small>{v.island}</small>
                )}
              </div>
            </li>
          ))}
        </ul>
        {visited.length > 5 && <p>And {visited.length - 5} more.</p>}
        {partial && <p className="fine">{partial}</p>}
      </div>
    ),
    <div key="finish">
      <p>You reached {ends[1]} at</p>
      <strong className="huge">{time(s.finish)}</strong>
      <p>
        {s.margin === 0
          ? "Right at sunset."
          : gap(s.margin) + (s.margin > 0 ? " before" : " after") + " sunset."}
      </p>
    </div>,
    <div key="summary">
      <p>Your ride style</p>
      <h2 className="style">{s.title}</h2>
      <dl className="facts">
        {facts(s).map(([value, label]) => (
          <div key={label}>
            <dd>{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
    </div>,
  ].filter(Boolean);
  const last = slides.length - 1;
  const step = (by: number) =>
    turn((i) => Math.min(last, Math.max(0, i + by)));
  const colors = skyColors(
    heights[Math.round((index / last) * (heights.length - 1))],
  );
  const done = (index + 1) / slides.length;
  const head = spot(at(reverse ? total * (1 - done) : total * done));
  const points = (reverse ? [...line].reverse() : line)
    .map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1))
    .join(" ");

  async function share() {
    tell("");
    try {
      const blob = await picture(s, ends[0], ends[1]);
      if (!blob) throw new Error();
      const file = new File([blob], "shimanami-wrapped.png", {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      tell("Image saved.");
    } catch (error) {
      // Closing the share sheet isn't a failure
      if ((error as Error).name !== "AbortError")
        tell("Couldn’t make the image. Take a screenshot instead.");
    }
  }

  return (
    <dialog
      ref={dialog}
      className="wrapped"
      tabIndex={-1}
      aria-label="Your Shimanami Kaido wrapped"
      style={
        {
          "--wrapTop": colors.top,
          "--wrapMid": colors.mid,
          "--wrapSea": colors.sea,
          "--wrapSun": colors.sun,
        } as CSSProperties
      }
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
    >
      <div className="wrappedPage">
        <svg
          className="wrappedRoute"
          viewBox={"0 0 360 " + box.toFixed(0)}
          aria-hidden
        >
          <polyline points={points} pathLength={1} />
          <polyline
            className="ridden"
            points={points}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - done}
          />
          <circle
            r="6"
            style={{ transform: `translate(${head.x}px, ${head.y}px)` }}
          />
        </svg>
        <button
          className="tap back"
          aria-label="Previous"
          disabled={!index}
          onClick={() => step(-1)}
        />
        <button
          className="tap next"
          aria-label="Next"
          disabled={index === last}
          onClick={() => step(1)}
        />
        <div className="wrappedTop">
          <div className="wrappedBars" aria-hidden>
            {slides.map((_, i) => (
              <i key={i} className={i <= index ? "on" : ""} />
            ))}
          </div>
          <span>Kaido wrapped</span>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="wrappedSlide" key={index} aria-live="polite">
          {slides[index]}
        </div>
        {index === last ? (
          <div className="wrappedEnd">
            <button className="wrappedShare" onClick={share}>
              <Share2 size={18} />
              Share image
            </button>
            <button aria-label="Back one slide" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            {note && <p role="status">{note}</p>}
          </div>
        ) : (
          index === 0 && <p className="wrappedHint">Tap to continue</p>
        )}
      </div>
    </dialog>
  );
}
