import { useState } from "react";
import { Moon, Sun, MapPin, Navigation } from "lucide-react";
import { checkpoints, total } from "./course";
import type { Place, Custom } from "./places";
import { ideas, combineVisits } from "./suggestions";
import type { Visit } from "./itinerary";
import Import from "./Import";

type Options = {
  reverse: boolean;
  dayGoal: number;
  initialPin: string;
  saved: string[];
  places: Place[];
  visits: Visit[];
  pace: number;
  start: (goal: number, overnight: string, visits: Visit[]) => void;
  add: (pin: Custom) => void;
};
export default function TripSetup({
  reverse,
  dayGoal,
  initialPin,
  saved,
  places,
  start,
  visits,
  pace,
  add,
}: Options) {
  const [idea, pick] = useState(-1);
  const [two, setTwo] = useState(!!dayGoal);
  const [choice, choose] = useState(
    initialPin ? "pin:" + initialPin : dayGoal ? "km:" + dayGoal : "",
  );
  const [adding, importPin] = useState(false);
  const route = reverse ? [...checkpoints].reverse() : checkpoints;
  const along = (km: number) => (reverse ? total - km : km);
  const pins = places.filter(
    (p) =>
      (saved.includes(p.name) ||
        p.name === "WAKKA" ||
        p.name === "Omishima Ikoi no Ie") &&
      p.km > 0.1 &&
      p.km < total - 0.1,
  );
  const pin = pins.find((p) => "pin:" + p.name === choice);
  const checkpoint = route
    .slice(1, -1)
    .find((c) => "km:" + along(c.km) === choice);
  const goal =
    two && pin ? along(pin.km) : two && checkpoint ? along(checkpoint.km) : 0;
  const extra = pin?.extra ?? 0;
  const itinerary = combineVisits(
    visits,
    ideas[idea],
    two,
    two && pin ? pin.name : "",
  );
  const sorted = itinerary
    .flatMap((v) => {
      const p = places.find((place) => place.name === v.name);
      return p ? [{ ...v, km: along(p.km), detour: p.extra * 2 }] : [];
    })
    .sort((a, b) => a.km - b.km);
  const to = route[route.length - 1].name;
  const days = two
    ? [
        {
          end: pin?.name ?? checkpoint?.name,
          km: goal + extra,
          stops: sorted.filter((v) => v.km <= goal + 0.02),
        },
        {
          end: to,
          km: total - goal + extra,
          stops: sorted.filter((v) => v.km > goal + 0.02),
        },
      ]
    : [{ end: to, km: total, stops: sorted }];
  if (adding)
    return (
      <>
        <button className="back" onClick={() => importPin(false)}>
          ← Back to trip
        </button>
        <Import
          places={places}
          add={({ name, lat, lon }) => {
            add({ name, lat, lon });
            choose("pin:" + name);
            importPin(false);
          }}
        />
      </>
    );
  return (
    <div className="setup">
      <p>
        {route[0].name} → {to} · {total.toFixed(1)} km
      </p>
      <b>How long are you riding?</b>
      <div className="length">
        <button aria-pressed={!two} onClick={() => setTwo(false)}>
          <Sun size={20} />1 day
        </button>
        <button aria-pressed={two} onClick={() => setTwo(true)}>
          <Moon size={20} />2 days
        </button>
      </div>
      {two && (
        <>
          <label>
            Where are you staying?
            <select value={choice} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose an overnight stop</option>
              {pins.length > 0 && (
                <optgroup label="Accommodation & saved places">
                  {pins.map((p) => (
                    <option key={p.name} value={"pin:" + p.name}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Route checkpoints">
                {route.slice(1, -1).map((c) => (
                  <option key={c.name} value={"km:" + along(c.km)}>
                    {c.km === 40.3 ? "Omishima · Tatara Park" : c.name} ·{" "}
                    {along(c.km).toFixed(1)} km
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <button className="back" onClick={() => importPin(true)}>
            <MapPin size={17} />
            Add accommodation from Google Maps
          </button>
          {choice.startsWith("pin:") && !pin && (
            <p role="alert">Choose a place between the start and finish.</p>
          )}
        </>
      )}
      <label>
        Suggested itinerary
        <select value={idea} onChange={(e) => pick(Number(e.target.value))}>
          <option value={-1}>
            {visits.length ? "Keep my planned stops" : "No extra stops"}
          </option>
          {ideas.map((item, i) => (
            <option key={item.title} value={i}>
              {item.title} · {(two ? item.long : item.short).length} stops
            </option>
          ))}
        </select>
      </label>
      {(!two || goal > 0) && (
        <div className="split">
          {days.map((leg, i) => {
            const km = leg.km + leg.stops.reduce((n, v) => n + v.detour, 0);
            const breaks = leg.stops.reduce((n, v) => n + v.minutes, 0);
            const mins = Math.round((km / pace) * 60) + breaks;
            return (
              <div key={i}>
                <span>
                  Day {i + 1} · {leg.end}
                </span>
                <b>{km.toFixed(1)} km</b>
                <small>
                  {Math.floor(mins / 60)}h {mins % 60}m at {pace} km/h
                  {breaks ? " incl. " + breaks + " min of stops" : ""}
                </small>
                {leg.stops.length > 0 && (
                  <small>{leg.stops.map((v) => v.name).join(" → ")}</small>
                )}
              </div>
            );
          })}
        </div>
      )}
      {idea >= 0 && (
        <a
          target="_blank"
          className="guide"
          href={
            "https://visitshimanami.com/suggested-itineraries/" +
            (two ? "865" : "387") +
            "/"
          }
        >
          Visit Shimanami route guide ↗
        </a>
      )}
      <p>
        {two
          ? "Tracking pauses at your overnight stop. Start day 2 when you’re ready to leave."
          : "Your sunset estimate will follow the full ride to " + to + "."}
      </p>
      <button
        className="primary"
        disabled={two && !goal}
        onClick={() => start(goal, two && pin ? pin.name : "", itinerary)}
      >
        <Navigation size={18} />
        {two ? "Start day 1" : "Start tracking"}
      </button>
    </div>
  );
}
