import { fill } from "./messages.mjs";

/**
 * Splits an uncompressed ROJSON file into parts and explains each one with the texts in `t`.
 * Each part is { start, end, kind, text }; kind is structure, name, text, number, raw or signature.
 */
export function describeBytes(b, t) {
  const parts = [];
  let p = 0;
  const say = (key, values = {}) => fill(t.parts[key], values);
  const mark = (n, kind, text) => {
    if (n) parts.push({ start: p, end: p + n, kind, text });
    p += n;
  };
  const read = (q, zigzag) => {
    let n = 0n, d = 0n;
    do n |= BigInt(b[q] & 127) << d, d += 7n; while (b[q++] > 127);
    return [zigzag ? (n & 1n ? -((n + 1n) >> 1n) : n >> 1n) : n, q];
  };
  const varint = (kind, text, zigzag) => {
    const [n, q] = read(p, zigzag);
    mark(q - p, kind, text(String(n)));
    return Number(n);
  };
  const uints = (n, kind, name) => {
    if (n < 2) return n ? [varint(kind, (value) => say("value", { name, value }))] : [];
    const w = b[p], start = p + 1, values = [];
    for (let i = 0; i < n; i++) {
      if (w === 0) values.push(0);
      else if (w < 8) values.push((b[start + Math.floor((i * w) / 8)] >> ((i * w) % 8)) & ((1 << w) - 1));
      else {
        let x = 0;
        for (let k = 0; k < w / 8; k++) x += b[start + k * n + i] * 256 ** k;
        values.push(x);
      }
    }
    mark(1, "structure", w === 0 ? say("allZero", { name }) : say(w === 1 ? "widthOne" : "width", { width: w }));
    mark(Math.ceil((n * w) / 8), kind, say("values", { name, count: n }));
    return values;
  };
  const sum = (values) => values.reduce((s, x) => s + x, 0);
  const bitmap = (n, name) => {
    let ones = 0;
    for (let i = 0; i < n; i++) ones += (b[p + (i >> 3)] >> (i & 7)) & 1;
    mark(Math.ceil(n / 8), n === 1 ? "number" : "structure", n === 1 ? name : say("bitmap", { name, count: n }));
    return ones;
  };
  const ints = (n, name) => {
    if (n < 2) return n && varint("number", (value) => say("value", { name, value }), true);
    const delta = b[p] === 1;
    mark(1, "structure", say(delta ? "deltaMode" : "baseMode", { name }));
    if (delta) varint("number", (value) => say("firstValue", { name, value }), true);
    varint("number", (value) => say(delta ? "smallestDifference" : "smallestValue", { name, value }), true);
    uints(delta ? n - 1 : n, "number", say(delta ? "aboveSmallestDifference" : "aboveSmallestValue", { name }));
  };
  const chunks = (n, kind, name) => {
    const total = sum(uints(n, "structure", say("sizeInBytes", { name })));
    mark(total, kind, n === 1 ? say("content", { name }) : say("contents", { name, count: n }));
  };
  const payload = (type, n, name, kind) => {
    switch (type) {
      case 1: return ints(n, name);
      case 2: return mark(8 * n, "number", say("floats", { name, count: n }));
      case 3: mark(1, "structure", say("decimalPlaces", { name, count: b[p] })); return ints(n, name);
      case 4: return chunks(n, kind ?? "text", name);
      case 5: {
        const q = varint("structure", (count) => say("dictionarySize", { name, count })), inner = b[p];
        mark(1, "structure", say("dictionaryType", { name, type: t.types[inner] }));
        payload(inner, q, name, kind);
        return void uints(n, "number", say("dictionaryIndexes", { name }));
      }
      case 6: return void bitmap(n, say("boolean", { name }));
      case 7: return column(sum(uints(n, "structure", say("itemCount", { name }))), name === t.root ? t.rootItems : say("itemsOf", { name }));
      case 8: return n === 1 ? record() : objects(n);
      case 9: {
        const q = varint("structure", (count) => say("mixedTypes", { name, count })), counts = new Array(q).fill(0);
        for (const tag of uints(n, "structure", say("typeOfEach", { name }))) counts[tag]++;
        return counts.forEach((count) => column(count, name));
      }
      case 10: return chunks(n, "number", name);
      case 11: {
        mark(1, "structure", say("dateLayout", { name }));
        const size = varint("structure", (count) => say("offsetSize", { name, count }));
        mark(size, "text", say("offset", { name }));
        return ints(n, name);
      }
      case 12: return mark(16 * n, "raw", say("uuid", { name }));
      case 13: {
        const total = sum(uints(n, "structure", say("fieldCount", { name }))), inner = b[p];
        mark(1, "structure", say("nameColumn", { type: t.types[inner] }));
        payload(inner, total, t.names, "name");
        return column(total, t.values);
      }
      case 14: return chunks(n, "raw", name);
      case 15: for (let i = 0; i < n; i++) record();
    }
  };
  const columnLabel = (type) => say("columnOf", { type: t.types[type & 15] }) + (type & 32 ? t.absentInSome : "") + (type & 16 ? t.withNulls : "");
  const rest = (type, n, name) => {
    if (type & 32) n -= bitmap(n, say("absent", { name }));
    if (type & 16) n -= bitmap(n, say("nulls", { name }));
    payload(type & 15, n, name);
  };
  const column = (n, name) => {
    const type = b[p];
    mark(1, "structure", say("value", { name, value: n === 1 ? t.types[type & 15] : columnLabel(type) }));
    rest(type, n, name);
  };
  const objects = (n) => {
    for (let k = varint("structure", (count) => say("fields", { count })); k > 0; k--) {
      const size = varint("structure", (count) => say("nameSize", { count }));
      const name = new TextDecoder().decode(b.subarray(p, p + size));
      mark(size, "name", say("fieldName", { name }));
      const type = b[p];
      mark(1, "structure", say("value", { name, value: columnLabel(type) }));
      if (type & 64) varint("structure", (count) => say("skip", { name, count }));
      rest(type, n, name);
    }
  };
  const record = () => {
    for (;;) {
      const start = p;
      let q = p;
      while (b[q] >= 32) q++;
      const name = new TextDecoder().decode(b.subarray(start, q));
      if (b[q] === 31) return mark(1, "structure", say("endOfObject"));
      mark(q - start, "name", say("fieldName", { name }));
      const type = b[p];
      mark(1, "structure", say("recordType", { name, type: t.types[type & 15] }));
      if (type & 16) varint("structure", (count) => say("skip", { name, count }));
      if (type === 4) {
        mark(b.indexOf(0, p) - p, "text", say("content", { name }));
        mark(1, "structure", say("endOfText", { name }));
      } else payload(type & 15, 1, name);
    }
  };
  mark(3, "signature", say("signature"));
  mark(1, "structure", say("version", { version: b[3] }));
  column(1, t.root);
  mark(4, "structure", say("checksum"));
  return parts;
}

/** How many times JSON writes a field name in this value. */
export const countNames = (x) =>
  Array.isArray(x) ? x.reduce((s, y) => s + countNames(y), 0)
    : x && typeof x === "object" ? Object.values(x).reduce((s, y) => s + 1 + countNames(y), 0) : 0;
