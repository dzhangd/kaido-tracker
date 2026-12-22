// Moving time only. Exclude the Onomichi ferry and long gaps between fixes.
export type Assist = "none" | "light" | "high";
export function activeCalories(
  kmh: number,
  hours: number,
  weight: number,
  assist: Assist,
) {
  const mph = kmh / 1.609344;
  // 2024 Adult Compendium, bicycling. Subtract one resting MET.
  const met =
    assist === "light"
      ? 6
      : assist === "high"
        ? 4
        : mph < 10
          ? 4
          : mph < 12
            ? 6.8
            : mph < 14
              ? 8
              : mph < 16
                ? 10
                : mph <= 20
                  ? 12
                  : 16.8;
  return (met - 1) * weight * hours;
}
export function dayInJapan(t: number) {
  return Math.floor((t + 9 * 3600000) / 86400000);
}
