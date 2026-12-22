import type { skyAt } from "./sky";

// The horizon sits at y=104. The arc meets it at sunrise and at sunset.
const horizon = 104,
  left = 176,
  right = 332,
  height = 76;
const point = (t: number) => ({
  x: left + (right - left) * t,
  y: horizon - height * Math.sin(Math.PI * t),
});
const line = (from: number, to: number) =>
  Array.from({ length: 41 }, (_, i) => {
    const p = point(from + ((to - from) * i) / 40);
    return (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1);
  }).join("");
const stars = [
  [20, 34, 1],
  [58, 14, 0.8],
  [104, 24, 1.1],
  [142, 12, 0.8],
  [158, 52, 1],
  [186, 22, 1.2],
  [207, 62, 0.8],
  [226, 14, 0.9],
  [252, 44, 1.1],
  [274, 18, 0.8],
  [296, 60, 1],
  [312, 28, 1.2],
  [340, 48, 0.9],
  [349, 14, 1],
];

export default function SunScene({
  sky,
  sunrise,
  sunset,
}: {
  sky: ReturnType<typeof skyAt>;
  sunrise: string;
  sunset: string;
}) {
  const { colors, progress, up, dark } = sky;
  const sun = point(progress);
  const moon = {
    x: 200 + 120 * sky.night,
    y: 58 - 30 * Math.sin(Math.PI * sky.night),
  };
  const light = up ? sun.x : moon.x;
  // Keep the reflection off the two times under the horizon
  const nearLabel =
    Math.min(Math.abs(light - left), Math.abs(light - right)) < 28;
  return (
    <svg className="sunScene" viewBox="0 0 360 132" aria-hidden>
      <defs>
        <radialGradient id="sunHalo">
          <stop offset="0" stopColor={colors.sun} stopOpacity=".6" />
          <stop offset="1" stopColor={colors.sun} stopOpacity="0" />
        </radialGradient>
        <clipPath id="aboveSea">
          <rect y="-40" width="360" height={horizon + 40} />
        </clipPath>
        <mask id="moonShape">
          <circle cx={moon.x} cy={moon.y} r="10" fill="white" />
          <circle cx={moon.x + 5} cy={moon.y - 3} r="8.5" fill="black" />
        </mask>
      </defs>
      <g fill="white" opacity={dark}>
        {stars.map(([x, y, r], i) => (
          <circle
            key={i}
            className="star"
            style={{ animationDelay: -i * 0.7 + "s" }}
            cx={x}
            cy={y}
            r={r}
          />
        ))}
      </g>
      <path
        d={line(0, 1)}
        fill="none"
        stroke="white"
        strokeOpacity={0.55 - dark * 0.3}
        strokeWidth="1.4"
        strokeDasharray="3 4"
      />
      {up && (
        <g clipPath="url(#aboveSea)">
          <path
            d={line(0, progress)}
            fill="none"
            stroke="white"
            strokeOpacity=".9"
            strokeWidth="1.8"
          />
          <circle cx={sun.x} cy={sun.y} r="38" fill="url(#sunHalo)" />
          <circle cx={sun.x} cy={sun.y} r="12" fill={colors.sun} />
        </g>
      )}
      <rect
        x={moon.x - 12}
        y={moon.y - 12}
        width="24"
        height="24"
        fill="#fff6d8"
        opacity={dark}
        mask="url(#moonShape)"
      />
      {/* Islands and a cable-stayed bridge, as on the route */}
      <g fill={colors.sea} stroke={colors.sea}>
        <path
          stroke="none"
          d="M188 105C193 98 197 92 203 92S212 98 219 105ZM280 105C286 98 290 90 297 91S307 98 315 105Z"
        />
        <path
          fill="none"
          strokeWidth="1.6"
          d="M206 100H292M232 105V80M266 105V80"
        />
        <path
          fill="none"
          strokeWidth=".6"
          d="M232 81L212 100M232 81L219 100M232 81L226 100M232 81L238 100M232 81L245 100M266 81L253 100M266 81L260 100M266 81L272 100M266 81L279 100M266 81L286 100"
        />
      </g>
      <g
        className="shimmer"
        stroke={up ? colors.sun : "#fff6d8"}
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity={up ? 0.75 : dark * 0.4}
      >
        {(nearLabel ? [11] : [11, 7, 9, 4]).map((w, i) => (
          <path key={i} d={`M${light - w} ${108 + i * 4}h${w * 2}`} />
        ))}
      </g>
      <circle cx={left} cy={horizon} r="2.5" fill="white" />
      <circle
        cx={right}
        cy={horizon}
        r="4"
        fill={colors.sea}
        stroke="white"
        strokeWidth="2"
      />
      <g className="sunLabels" textAnchor="middle" stroke={colors.sea}>
        <text x={left} y="121">
          {sunrise}
        </text>
        <text x={right} y="121">
          {sunset}
        </text>
      </g>
    </svg>
  );
}
