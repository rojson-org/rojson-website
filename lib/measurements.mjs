import measurements from "../content/measurements.json" with { type: "json" };

export default measurements;

export const find = (rows, format) => rows.find((x) => x.format === format && !x.variant);

const UNITS = { fr: { MB: "Mo", B: "o" }, ru: { MB: "МБ", B: "Б", ms: "мс", µs: "мкс" } };

/** Formatters of sizes and times in one language. */
export function units(tag) {
  const number = (n, min, max) => n.toLocaleString(tag, { minimumFractionDigits: min, maximumFractionDigits: max });
  const unit = (name) => `\u00a0${UNITS[tag]?.[name] ?? name}`;
  return {
    megabytes: (n) => `${number(n / 1e6, 2, 2)}${unit("MB")}`,
    bytes: (n) => `${number(n, 0, 0)}${unit("B")}`,
    milliseconds: (n) => `${number(n, 0, n < 10 ? 1 : 0)}${unit("ms")}`,
    microseconds: (n) => `${number(n, 2, 2)}${unit("µs")}`,
    ratio: (n) => `${number(n, 0, 1)}×`,
  };
}
