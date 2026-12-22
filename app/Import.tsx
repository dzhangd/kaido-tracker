import { useState } from "react";
import { imported, type Place } from "./places";

function coordinates(s: string) {
  const m = s.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  return m ? { lat: Number(m[1]), lon: Number(m[2]) } : null;
}
async function parse(input: string) {
  const pair = coordinates(input);
  if (pair) return { ...pair, name: "" };
  const link = input.match(/https?:\/\/[^\s]+/)?.[0];
  if (!link) throw Error("Paste a Google Maps link or latitude, longitude.");
  let url = new URL(link);
  if (["maps.app.goo.gl", "goo.gl"].includes(url.hostname)) {
    const response = await fetch("/api/expand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: link }),
    });
    if (!response.ok)
      throw Error(
        "Couldn’t expand the short link. Open it in a browser and copy the full Maps URL, or paste coordinates.",
      );
    url = new URL((await response.json()).url);
  }
  if (
    !/^(?:maps\.|www\.)?google\.(?:com|co\.jp|co\.uk|com\.au|ca|de|fr|es|it|nl|com\.sg|co\.nz|com\.tw|co\.in)$/.test(
      url.hostname,
    )
  )
    throw Error("Use a Google Maps place link or paste coordinates.");
  const path = decodeURIComponent(url.pathname);
  const place = path.match(/\/place\/([^/]+)/)?.[1]?.replace(/\+/g, " ") ?? "";
  const pin = [
    ...decodeURIComponent(url.href).matchAll(/!3d(-?[\d.]+)!4d(-?[\d.]+)/g),
  ].pop();
  const query = url.searchParams;
  const options = [
    query.get("destination"),
    query.get("q"),
    query.get("query"),
    place,
    path.match(/\/search\/([^/]+)/)?.[1],
    path
      .split("/dir/")[1]
      ?.split("/")
      .filter((p) => p && !p.startsWith("@") && !p.startsWith("data="))
      .pop(),
  ];
  const position = pin
    ? coordinates(pin[1] + "," + pin[2])
    : options.map((s) => coordinates(s ?? "")).find(Boolean);
  const center = path.match(/@(-?[\d.]+),(-?[\d.]+)/);
  const point =
    position ?? (center ? coordinates(center[1] + "," + center[2]) : null);
  if (!point)
    throw Error(
      "No pin coordinates found. In Maps, press and hold the spot, then copy its latitude and longitude here.",
    );
  return {
    ...point,
    name: coordinates(place) ? "" : place.slice(0, 60),
    approx: !position,
  };
}
export default function Import({
  add,
  places,
}: {
  add: (place: Place) => void;
  places: Place[];
}) {
  const [text, edit] = useState(""),
    [name, rename] = useState(""),
    [error, warn] = useState(""),
    [pending, wait] = useState(false),
    [preview, set] = useState<Place>(),
    [approx, confirm] = useState(false);
  async function find() {
    wait(true);
    warn("");
    try {
      const point = await parse(text);
      const spot = imported(point);
      if (spot.gap > 0.35)
        throw Error(
          "That pin is outside the mapped cycling area or too far from a connected road. Try a nearby road entrance.",
        );
      confirm("approx" in point && !!point.approx);
      set(spot);
      rename(point.name);
    } catch (e) {
      warn(e instanceof Error ? e.message : "Check the Maps link.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="import">
      <p>
        Paste a Google Maps place link or coordinates. Short links go through
        this app to Google for expansion. The saved pin stays in this browser.
      </p>
      <input
        placeholder="Maps link or 34.30, 133.09"
        value={text}
        aria-label="Google Maps link or coordinates"
        disabled={pending}
        onChange={(e) => {
          edit(e.target.value);
          set(undefined);
          warn("");
        }}
      />
      {preview && (
        <>
          <p>
            {approx
              ? "Only the map center was available. Check that this is the right spot before saving. "
              : ""}
            <a
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                preview.lat +
                "," +
                preview.lon
              }
              target="_blank"
            >
              {preview.lat.toFixed(5)}, {preview.lon.toFixed(5)} ↗
            </a>
            <br />
            Estimated round trip off the route ·{" "}
            {(preview.extra * 2).toFixed(1)} km
          </p>
          <input
            placeholder="Stop name"
            aria-label="Stop name"
            maxLength={60}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        className="primary"
        disabled={pending}
        onClick={() => {
          if (!preview) return find();
          const title = name.trim();
          if (
            !title ||
            title.endsWith("?") ||
            [
              "Ride settings",
              "Nearby bookmarks",
              "Next destination",
              "Route checkpoints",
              "Daily finish",
              "Import from Maps",
              "Reset ride",
              "Plan your trip",
              "Reverse route",
            ].includes(title) ||
            places.some((p) => p.name.toLowerCase() === title.toLowerCase())
          )
            return warn("Choose a unique stop name.");
          add({ ...preview, name: title });
        }}
      >
        {pending ? "Checking…" : preview ? "Save bookmark" : "Find pin"}
      </button>
    </div>
  );
}
