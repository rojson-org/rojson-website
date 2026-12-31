const isObject = (x) => typeof x === "object" && x !== null;

/** `messages` with every missing text taken from `fallback`. */
export function withFallback(fallback, messages) {
  if (!isObject(fallback)) return typeof messages === typeof fallback ? messages : fallback;
  if (!isObject(messages)) return fallback;
  const keys = Object.keys(fallback).map((k) => [k, withFallback(fallback[k], messages[k])]);
  return Array.isArray(fallback) ? keys.map(([, x]) => x) : Object.fromEntries(keys);
}

/** Replaces each {name} in the text. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);

/** Picks the text for a count from { one, other, ... } and fills in {count}. */
export function plural(tag, texts, count) {
  const text = texts[new Intl.PluralRules(tag).select(count)] ?? texts.other;
  return fill(text, { count: count.toLocaleString(tag) });
}
