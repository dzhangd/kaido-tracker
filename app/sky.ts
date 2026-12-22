import { getPosition, getTimes } from "suncalc";

const day = 86400000;
const names = ["top", "mid", "glow", "sea", "sun"] as const;
type Colors = Record<(typeof names)[number], string>;
// Colors by the sun's height in degrees. White text sits on top, mid and sea,
// so those three stay dark at every hour. Only glow and sun are bright.
const palette: [number, ...string[]][] = [
  [-18, "#070d22", "#0d1838", "#1a2a50", "#08112a", "#ff7a3c"],
  [-8, "#121b45", "#2c2d66", "#754878", "#141a40", "#ff7a3c"],
  [-1, "#2b2e6b", "#6b3a70", "#f5834a", "#3a2a56", "#ff8a3c"],
  [4, "#2f4d8c", "#874a5c", "#ffb258", "#583a58", "#ffa53f"],
  [12, "#1f5ba6", "#2e6eb2", "#b5daee", "#1c568f", "#ffd766"],
  [30, "#1557ac", "#2a70bd", "#a3d6f4", "#14538f", "#fff0b0"],
];
const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function skyColors(altitude: number): Colors {
  const last = palette.length - 1;
  const h = Math.min(palette[last][0], Math.max(palette[0][0], altitude));
  const i = Math.max(
    1,
    palette.findIndex((row) => h <= row[0]),
  );
  const [from, to] = [palette[i - 1], palette[i]];
  const part = (h - from[0]) / (to[0] - from[0]);
  return Object.fromEntries(
    names.map((name, n) => {
      const a = channels(from[n + 1] as string);
      const b = channels(to[n + 1] as string);
      const mix = a.map((v, c) => Math.round(v + (b[c] - v) * part));
      return [name, "rgb(" + mix.join(" ") + ")"];
    }),
  ) as Colors;
}

export function skyAt(now: number, lat: number, lon: number) {
  const times = getTimes(new Date(now), lat, lon, 0, 540);
  const sunrise = times.sunrise!.getTime(),
    sunset = times.sunset!.getTime();
  const altitude = getPosition(new Date(now), lat, lon).altitude;
  const night = day - (sunset - sunrise);
  return {
    sunrise,
    altitude,
    up: now >= sunrise && now <= sunset,
    // 0 at sunrise, 1 at sunset
    progress: Math.min(1, Math.max(0, (now - sunrise) / (sunset - sunrise))),
    // 0 at sunset, 1 at the next sunrise
    night: Math.min(
      1,
      Math.max(
        0,
        (now > sunset ? now - sunset : now - sunrise + night) / night,
      ),
    ),
    dark: Math.min(1, Math.max(0, (-altitude - 3) / 9)),
    colors: skyColors(altitude),
  };
}
