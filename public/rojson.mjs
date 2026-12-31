const NULL = 0, INT = 1, FLOAT = 2, DECIMAL = 3, TEXT = 4, DICT = 5, BOOL = 6, LIST = 7,
  OBJECT = 8, MIXED = 9, BIGINT = 10, DATE = 11, UUID = 12, MAP = 13, BYTES = 14, RECORDS = 15;
const TEXT_TYPES = [TEXT, DICT, DATE, UUID];
const SCALAR_TYPES = [INT, FLOAT, DECIMAL, TEXT, BIGINT, DATE, UUID, BYTES];
const VERSION = 5, COMPRESSED = 0x80;
const HAS_NULL = 0x10, HAS_ABSENT = 0x20, HAS_SIZE = 0x40;
const RECORD_BLOCK = 0x0f, RECORD_SIZED = 0x10, RECORD_END = 0x1f;
const MIN_SIZED = 64, MIN_SIZED_IN_RECORD = 1024;
const ZERO_TERMINATED = 3, MIN_ZERO_TERMINATED = 48, MIN_MEAN_ZERO_TERMINATED = 6;
const MAX_FOR_DEFLATE = 65536;
let forDeflate = false;
const MAX_DEPTH = 128, MAX_DIGITS = 4300, MAX_SCALE = 9;
const WIDTHS = [0, 1, 2, 4, 8, 16, 32, 64];
const TYPED_ARRAYS = { 8: Uint8Array, 16: Uint16Array, 32: Uint32Array, 64: BigUint64Array };
const I64_MIN = -(2n ** 63n), I64_MAX = 2n ** 63n - 1n;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const DATE_RE = /^\d{4}-\d\d-\d\d(?:([T ])\d\d:\d\d:\d\d(\.\d{3}|\.\d{6})?(Z|[+-]\d\d:\d\d)?)?$/;
const CONTROL_RE = /[\0-\x1f]/;
const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DATE_LAYOUTS = [0, 1, 2, 3, 5, 6, 7, 10, 11, 14, 15];
const OFFSET_RE = /^(?:Z|[+-]\d\d:\d\d)?$/;
const UNITS_PER_DAY = [1, 86400, 86400e3, 86400e6];
const LONG_NAME = 64;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) {
  throw new Error("rojson.mjs requires a little-endian platform");
}

export class ROJSONError extends Error {
  name = "ROJSONError";
}

const zlib = globalThis.process?.getBuiltinModule?.("node:zlib");
const MIN_COMPRESSIBLE = 48;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let k = 0; k < 8; k++) i = i & 1 ? (i >>> 1) ^ 0xedb88320 : i >>> 1;
  return i;
});

function crc32(b) {
  if (zlib?.crc32) return zlib.crc32(b);
  let c = -1;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

function concat(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function varint(n) {
  const out = [];
  if (typeof n === "bigint") {
    for (; n > 127n; n >>= 7n) out.push(Number(n & 127n) | 128);
    n = Number(n);
  }
  for (; n > 127; n = Math.floor(n / 128)) out.push((n % 128) | 128);
  out.push(n);
  return out;
}

function zigzag(n) {
  if (typeof n === "bigint" || Math.abs(n) > 2 ** 51) {
    n = BigInt(n);
    return varint(n >= 0n ? 2n * n : -2n * n - 1n);
  }
  return varint(n >= 0 ? 2 * n : -2 * n - 1);
}

const withSize = (b) => concat([varint(b.length), b]);

function minMax(v) {
  let lo = v[0], hi = v[0];
  for (let i = 1; i < v.length; i++) {
    if (v[i] < lo) lo = v[i];
    if (v[i] > hi) hi = v[i];
  }
  return [lo, hi];
}

function packBits(v, w) {
  const p = 8 / w, out = new Uint8Array(Math.ceil(v.length / p));
  for (let i = 0; i < v.length; i++) out[(i / p) | 0] |= Number(v[i]) << ((i % p) * w);
  return out;
}

const encodeBitmap = (v) => packBits(v, 1);

function toPlanes(b, k) {
  const n = b.length / k, out = new Uint8Array(b.length);
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) out[j * n + i] = b[i * k + j];
  return out;
}

function fromPlanes(d, k) {
  const n = d.length / k, out = new Uint8Array(d.length);
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) out[i * k + j] = d[j * n + i];
  return out.buffer;
}

function encodeUints(v) {
  if (v.length < 2) return v.length ? varint(v[0]) : [];
  const [, hi] = minMax(v);
  const w = WIDTHS.find((x) => hi < 2 ** x);
  if (w === 0) return [0];
  if (w < 8) return concat([[w], packBits(v, w)]);
  const a = w === 64 ? BigUint64Array.from(v, BigInt)
    : typeof hi === "bigint" ? TYPED_ARRAYS[w].from(v, Number) : new TYPED_ARRAYS[w](v);
  return concat([[w], w === 8 ? a : toPlanes(new Uint8Array(a.buffer), w / 8)]);
}

function encodeInts(v) {
  if (v.length < 2) return v.length ? zigzag(v[0]) : [];
  let wide = false;
  for (const x of v) if (typeof x === "bigint" || x > 2 ** 51 || x < -(2 ** 51)) { wide = true; break; }
  v = wide ? Array.from(v, BigInt) : Float64Array.from(v);
  const [lo] = minMax(v);
  const base = [[0], zigzag(lo), encodeUints(v.map((x) => x - lo))];
  const d = v.slice(1);
  for (let i = 0; i < d.length; i++) d[i] -= v[i];
  const [dlo, dhi] = minMax(d);
  if (dlo < I64_MIN || dhi > I64_MAX) return concat(base);
  const delta = [[1], zigzag(v[0]), zigzag(dlo), encodeUints(d.map((x) => x - dlo))];
  const sizeOf = (parts) => parts.reduce((n, x) => n + x.length, 0);
  return concat(sizeOf(delta) < sizeOf(base) ? delta : base);
}

function utf8Length(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    n += c < 0x80 ? 1 : c < 0x800 || (c & 0xf800) === 0xd800 ? 2 : 3;
  }
  return n;
}

function utf8(s) {
  if (!s.isWellFormed()) throw new TypeError("text contains a lone surrogate");
  return encoder.encode(s);
}

const encodeChunks = (v) => concat([encodeUints(v.map((b) => b.length)), ...v]);

function encodeTexts(v) {
  if (v.length === 1) return encodeChunks([utf8(v[0])]);
  const joined = v.join("");
  if (forDeflate && joined.length + v.length >= MIN_ZERO_TERMINATED && joined.length >= MIN_MEAN_ZERO_TERMINATED * v.length && !joined.includes("\0")) {
    return concat([[ZERO_TERMINATED], utf8(v.join("\0")), [0]]);
  }
  const blob = encoder.encode(joined);
  if (blob.length === joined.length) return concat([encodeUints(v.map((s) => s.length)), blob]);
  const sizes = new Array(v.length), buf = new Uint8Array(3 * joined.length);
  let p = 0;
  for (let i = 0; i < v.length; i++) {
    if (!v[i].isWellFormed()) throw new TypeError("text contains a lone surrogate");
    p += sizes[i] = encoder.encodeInto(v[i], buf.subarray(p)).written;
  }
  return concat([encodeUints(sizes), buf.subarray(0, p)]);
}

function toDecimal(v) {
  for (let e = 0; e <= MAX_SCALE; e++) {
    const m = 10 ** e, out = new Array(v.length);
    let k = 0;
    for (; k < v.length; k++) {
      const x = v[k], i = Math.round(x * m);
      if (Math.abs(i) > MAX_SAFE || i / m !== x || Object.is(x, -0)) break;
      out[k] = i;
    }
    if (k === v.length) return [e, out];
  }
  return null;
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const TWO_DIGITS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

function parseDigits(s, p, length) {
  let x = 0;
  for (const end = p + length; p < end; p++) {
    const c = s.charCodeAt(p) - 48;
    if (!(c >= 0 && c <= 9)) return NaN;
    x = 10 * x + c;
  }
  return x;
}

function epochDay(s) {
  const year = parseDigits(s, 0, 4), m = parseDigits(s, 5, 2), d = parseDigits(s, 8, 2);
  if (!(year >= 1 && m >= 1 && m <= 12 && d >= 1) || s[4] !== "-" || s[7] !== "-") return NaN;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  if (d > MONTH_DAYS[m - 1] + (m === 2 && leap)) return NaN;
  const y = m < 3 ? year - 1 : year, era = Math.floor(y / 400), e = y - 400 * era;
  const dayOfYear = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146097 + 365 * e + Math.floor(e / 4) - Math.floor(e / 100) + dayOfYear - 719468;
}

function encodeDates(v) {
  const m = DATE_RE.exec(v[0]);
  if (!m) return null;
  const out = new Array(v.length), sep = m[1], offset = m[3] ?? "";
  if (sep === undefined) {
    for (let i = 0; i < v.length; i++) {
      out[i] = epochDay(v[i]);
      if (v[i].length !== 10 || Number.isNaN(out[i])) return null;
    }
    return concat([[0, 0], encodeInts(out)]);
  }
  const fractional = v.find((s) => s[19] === "."), places = fractional ? fractional.length - 20 - offset.length : 0;
  if (places !== 0 && places !== 3 && places !== 6) return null;
  const wholeLength = 19 + offset.length, scale = 10 ** places;
  const omitsZero = fractional !== undefined && v.some((s) => s.length === wholeLength);
  for (let i = 0; i < v.length; i++) {
    const s = v[i], hasFraction = s.length !== wholeLength;
    if (hasFraction && (!places || s.length !== wholeLength + 1 + places || s[19] !== ".")) return null;
    const h = parseDigits(s, 11, 2), min = parseDigits(s, 14, 2), sec = parseDigits(s, 17, 2);
    const fraction = hasFraction ? parseDigits(s, 20, places) : 0;
    if (!(h < 24 && min < 60 && sec < 60) || s[13] !== ":" || s[16] !== ":" || s[10] !== sep) return null;
    if (!s.endsWith(offset) || (omitsZero && hasFraction && fraction === 0)) return null;
    const total = 86400 * epochDay(s) + 3600 * h + 60 * min + sec;
    if (Number.isNaN(total + fraction)) return null;
    const x = total * scale + fraction;
    out[i] = Math.abs(x) <= MAX_SAFE ? x : BigInt(total) * BigInt(scale) + BigInt(fraction);
  }
  const layout = 1 + places / 3 + (sep === " " ? 4 : 0) + (omitsZero ? 8 : 0);
  return concat([[layout], withSize(encoder.encode(offset)), encodeInts(out)]);
}

function dateRange(type) {
  const u = BigInt(UNITS_PER_DAY[type]);
  return [-719162n * u, 2932897n * u - 1n];
}

function dateFormatter(layout, offset) {
  const type = layout & 3, perDay = UNITS_PER_DAY[type], perSecond = perDay / 86400, seen = new Map();
  const sep = layout & 4 ? " " : "T", places = 3 * (type - 1);
  const formatDay = (d) => {
    let s = seen.get(d);
    if (s === undefined) seen.set(d, (s = new Date(d * 86400e3).toISOString().slice(0, 10)));
    return s;
  };
  if (type === 0) return formatDay;
  return (x) => {
    let d, rest;
    if (typeof x === "bigint") {
      rest = Number(((x % BigInt(perDay)) + BigInt(perDay)) % BigInt(perDay));
      d = Number((x - BigInt(rest)) / BigInt(perDay));
    } else {
      d = Math.floor(x / perDay);
      rest = x - d * perDay;
    }
    const sec = Math.floor(rest / perSecond), f = rest - sec * perSecond;
    const fraction = places && !(layout & 8 && f === 0) ? "." + String(f).padStart(places, "0") : "";
    return formatDay(d) + sep + TWO_DIGITS[Math.floor(sec / 3600)] + ":" + TWO_DIGITS[Math.floor(sec / 60) % 60] +
      ":" + TWO_DIGITS[sec % 60] + fraction + offset;
  };
}

function encodePlain(v, type) {
  if (type === INT) {
    const [lo, hi] = minMax(v);
    if (lo >= I64_MIN && hi <= I64_MAX) return [INT, encodeInts(v)];
    const s = v.map(String);
    if (s.some((x) => x.length > MAX_DIGITS)) throw new TypeError("integer too large");
    return [BIGINT, encodeTexts(s)];
  }
  if (type === FLOAT) {
    const d = toDecimal(v);
    if (d) return [DECIMAL, concat([[d[0]], encodeInts(d[1])])];
    return [FLOAT, toPlanes(new Uint8Array(Float64Array.from(v).buffer), 8)];
  }
  if (type === BYTES) return [BYTES, encodeChunks(v)];
  if (v.every((s) => s.length === 36 && UUID_RE.test(s))) {
    const h = v.join("").replaceAll("-", ""), out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16);
    return [UUID, out];
  }
  const dates = encodeDates(v);
  return dates ? [DATE, dates] : [TEXT, encodeTexts(v)];
}

function encodeScalars(v, type) {
  const [code, payload] = encodePlain(v, type);
  if (payload.length <= v.length || type === BYTES) return [code, payload];
  if (v.length > 1024 && new Set(v.slice(0, 1024)).size === 1024) return [code, payload];
  const positions = new Map(), unique = [], indices = new Array(v.length);
  for (let i = 0; i < v.length; i++) {
    const x = v[i], key = x === 0 && Object.is(x, -0) ? "-0" : x;
    let k = positions.get(key);
    if (k === undefined) {
      k = unique.push(x) - 1;
      if (2 * k >= v.length) return [code, payload];
      positions.set(key, k);
    }
    indices[i] = k;
  }
  const [uniqueCode, uniquePayload] = encodePlain(unique, type);
  const dict = concat([varint(positions.size), [uniqueCode], uniquePayload, encodeUints(indices)]);
  return dict.length < payload.length ? [DICT, dict] : [code, payload];
}

function pivot(v) {
  const cols = [], indexes = new Map();
  let total = 0;
  for (let i = 0; i < v.length; i++) {
    const o = v[i];
    let j = 0;
    for (const name of Object.keys(o)) {
      const x = o[name];
      if (x === undefined) continue;
      let col = cols[j];
      if (col?.name !== name) {
        j = indexes.get(name) ?? cols.length;
        if (j === cols.length) {
          indexes.set(name, j);
          cols.push({ name, values: [], present: null });
        }
        col = cols[j];
      }
      j++;
      total++;
      if (col.present === null && col.values.length !== i) {
        col.present = Array.from(col.values, (_, k) => k);
      }
      col.present?.push(i);
      col.values.push(x);
    }
  }
  return [cols, total];
}

function prefersMap(cols, n, total) {
  const k = cols.length;
  if (k <= 32) return false;
  if (k * n > 8 * total) return true;
  const types = () => new Set(cols.flatMap((c) => c.values.map(normalize)).filter((x) => x !== null).map(classify));
  return total < 4 * k && (k > 1024 || types().size < 2);
}

function encodeObjects(v, depth) {
  const [cols, total] = pivot(v), n = v.length;
  const control = cols.some((c) => CONTROL_RE.test(c.name));
  if (prefersMap(cols, n, total) || (n === 1 && control)) {
    const names = [], values = [], sizes = [];
    for (const o of v) {
      const before = names.length;
      for (const k of Object.keys(o)) {
        if (o[k] === undefined) continue;
        names.push(k);
        values.push(o[k]);
      }
      sizes.push(names.length - before);
    }
    const [type, payload] = encodeScalars(names, TEXT);
    return [MAP, concat([encodeUints(sizes), [type], payload, encodeColumn(values, depth + 1)])];
  }
  if (n === 1) return [OBJECT, encodeRecord(cols, depth)];
  if (n <= 16 && total && cols.length * n >= 2 * total && !control) {
    return [RECORDS, concat(v.map((o) => encodeRecord(pivot([o])[0], depth)))];
  }
  const out = [varint(cols.length)];
  for (const { name, values, present } of cols) {
    let col = encodeColumn(values, depth + 1);
    if (values.length < n) {
      const absent = new Uint8Array(n).fill(1);
      if (present) for (const i of present) absent[i] = 0;
      else absent.fill(0, 0, values.length);
      col = concat([[col[0] | HAS_ABSENT], encodeBitmap(absent), col.subarray(1)]);
    }
    if (col.length > MIN_SIZED && !forDeflate) col = concat([[col[0] | HAS_SIZE], withSize(col.subarray(1))]);
    out.push(withSize(utf8(name)), col);
  }
  return [OBJECT, concat(out)];
}

function encodeRecord(cols, depth) {
  const out = [];
  for (const { name, values } of cols) {
    let col = encodeColumn(values, depth + 1);
    if (col[0] === TEXT) {
      const b = encoder.encode(normalize(values[0]));
      if ((forDeflate || b.length < MIN_SIZED_IN_RECORD) && !b.includes(0)) {
        out.push(utf8(name), [TEXT], b, [0]);
        continue;
      }
    }
    if (col[0] === TEXT || (col.length > MIN_SIZED_IN_RECORD && !forDeflate)) {
      col = concat([[col[0] | RECORD_SIZED], withSize(col.subarray(1))]);
    }
    out.push(utf8(name), col);
  }
  out.push([RECORD_END]);
  return concat(out);
}

function classify(x) {
  switch (typeof x) {
    case "string": return TEXT;
    case "number": return Number.isSafeInteger(x) && !Object.is(x, -0) ? INT : FLOAT;
    case "boolean": return BOOL;
    case "bigint": return INT;
    case "object": return Array.isArray(x) ? LIST : x instanceof Uint8Array ? BYTES : OBJECT;
    default: throw new TypeError(`unsupported type: ${typeof x}`);
  }
}

function encodePayload(v, depth) {
  let classes = v.map(classify);
  let order = [...new Set(classes)];
  if (order.includes(INT) && order.includes(FLOAT) && !v.some((x) => typeof x === "bigint")) {
    classes = classes.map((c) => (c === INT ? FLOAT : c));
    order = [...new Set(classes)];
  }
  if (order.length > 1) {
    return [MIXED, concat([
      varint(order.length), encodeUints(classes.map((c) => order.indexOf(c))),
      ...order.map((c) => encodeColumn(v.filter((_, i) => classes[i] === c), depth + 1)),
    ])];
  }
  switch (order[0]) {
    case INT: case FLOAT: case TEXT: case BYTES: return encodeScalars(v, order[0]);
    case BOOL: return [BOOL, encodeBitmap(v)];
    case LIST: {
      const items = [];
      for (const x of v) for (const y of x) items.push(y);
      return [LIST, concat([encodeUints(v.map((x) => x.length)), encodeColumn(items, depth + 1)])];
    }
    default: return encodeObjects(v, depth);
  }
}

function normalize(x) {
  if (typeof x !== "object" || x === null) return x === undefined ? null : x;
  if (x instanceof Uint8Array) return x;
  if (x instanceof ArrayBuffer) return new Uint8Array(x);
  if (typeof x.toJSON === "function") return normalize(x.toJSON());
  if (ArrayBuffer.isView(x)) return x instanceof DataView ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : Array.from(x);
  if (x instanceof Number || x instanceof String || x instanceof Boolean || x instanceof BigInt) return x.valueOf();
  return x;
}

function encodeColumn(v, depth) {
  if (depth > MAX_DEPTH) throw new TypeError(`more than ${MAX_DEPTH} levels`);
  v = Array.from(v, normalize);
  const values = v.includes(null) ? v.filter((x) => x !== null) : v;
  if (!values.length) return Uint8Array.of(NULL);
  const [type, payload] = encodePayload(values, depth);
  if (values.length === v.length) return concat([[type], payload]);
  return concat([[type | HAS_NULL], encodeBitmap(v.map((x) => x === null)), payload]);
}

function isSmall(value) {
  let budget = MAX_FOR_DEFLATE;
  const spend = (x, depth) => {
    if (typeof x === "string") budget -= x.length;
    else if (typeof x !== "object" || x === null) budget -= 1;
    else if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer) budget -= x.byteLength;
    else if (depth <= MAX_DEPTH) {
      budget -= 1;
      if (Array.isArray(x)) {
        for (let i = 0; i < x.length && budget >= 0; i++) spend(x[i], depth + 1);
      } else {
        for (const k in x) {
          if (budget < 0) break;
          spend(x[k], depth + 1);
        }
      }
    }
  };
  spend(value, 0);
  return budget >= 0;
}

function encodeBody(value, replacer, compressing) {
  if (replacer) value = applyReplacer(value, replacer);
  if (value === undefined) throw new TypeError("undefined cannot be encoded");
  const before = forDeflate;
  forDeflate = compressing && isSmall(value);
  try {
    return encodeColumn([value], 0);
  } finally {
    forDeflate = before;
  }
}

function seal(body, z) {
  const size = varint(body.length);
  const smaller = z && size.length + z.length < body.length;
  const b = concat([[0x52, 0x4f, 0x4a, smaller ? VERSION | COMPRESSED : VERSION],
    ...(smaller ? [size, z] : [body]), [0, 0, 0, 0]]);
  const end = b.length - 4;
  new DataView(b.buffer).setUint32(end, crc32(b.subarray(0, end)), true);
  return b;
}

function applyReplacer(value, replacer) {
  const names = Array.isArray(replacer) ? new Set(replacer.map(String)) : null;
  const visit = (owner, key, depth) => {
    if (depth > MAX_DEPTH) throw new TypeError(`more than ${MAX_DEPTH} levels`);
    let x = owner[key];
    if (typeof x?.toJSON === "function" && !(x instanceof Uint8Array)) x = x.toJSON(key);
    if (!names) x = replacer.call(owner, key, x);
    x = x === undefined ? x : normalize(x);
    if (typeof x !== "object" || x === null || x instanceof Uint8Array) return x;
    if (Array.isArray(x)) return Array.from(x, (_, i) => visit(x, String(i), depth + 1));
    const out = {};
    for (const k of Object.keys(x)) if (!names || names.has(k)) define(out, k, visit(x, k, depth + 1));
    return out;
  };
  return visit({ "": value }, "", 0);
}

function isIncompressible(b) {
  if (b.length < 65536) return false;
  const resists = (start, size) => zlib.deflateRawSync(b.subarray(start, start + size)).length >= 0.99 * size;
  for (let i = 0; i < 5; i++) if (!resists(Math.floor((b.length - 8192) / 4) * i, 8192)) return false;
  return resists((b.length - 32768) >> 1, 32768);
}

/** Converts a value to ROJSON bytes. In browsers, use stringifyAsync to compress. */
export function stringify(value, replacer = null, { compress = true } = {}) {
  const compresses = compress && !!zlib, body = encodeBody(value, replacer, compresses);
  if (compresses && isIncompressible(body)) return seal(body, null);
  if (!compresses || body.length < MIN_COMPRESSIBLE) return seal(body, null);
  return seal(body, zlib.deflateRawSync(body, { level: body.length > 1 << 20 ? 3 : 6 }));
}

/** Like stringify, and compresses in browsers too. */
export async function stringifyAsync(value, replacer = null, options = {}) {
  if (zlib || options.compress === false) return stringify(value, replacer, options);
  const body = encodeBody(value, replacer, true);
  const stream = new Blob([body]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return seal(body, new Uint8Array(await new Response(stream).arrayBuffer()));
}

function huffman(lengths, isCodeLengths) {
  const counts = new Uint16Array(16), next = new Uint16Array(16);
  let max = 0, left = 1, code = 0;
  for (const t of lengths) {
    counts[t]++;
    if (t > max) max = t;
  }
  counts[0] = 0;
  for (let i = 1; i <= 15; i++) {
    next[i] = code = (code + counts[i - 1]) << 1;
    left = 2 * left - counts[i];
    if (left < 0) throw new ROJSONError("deflate: too many codes");
  }
  if (left > 0 && max && (isCodeLengths || max > 1)) throw new ROJSONError("deflate: incomplete codes");
  const out = new Uint16Array(1 << max);
  for (let s = 0; s < lengths.length; s++) {
    const t = lengths[s];
    if (!t) continue;
    let c = next[t]++, reversed = 0;
    for (let i = 0; i < t; i++, c >>= 1) reversed = (reversed << 1) | (c & 1);
    for (; reversed < out.length; reversed += 1 << t) out[reversed] = (s << 4) | t;
  }
  return out;
}

const CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTANCE_EXTRA = Array.from({ length: 30 }, (_, i) => Math.max(0, (i >> 1) - 1));
const accumulate = (extra, x) => extra.map((e) => (x += 2 ** e) - 2 ** e);
const LENGTH_BASE = accumulate(LENGTH_EXTRA, 3), DISTANCE_BASE = accumulate(DISTANCE_EXTRA, 1);
LENGTH_BASE[28] = 258;
let fixedTables;

/** Opens raw deflate data that must take all the input and yield exactly `size` bytes. */
export function inflate(b, size) {
  if (size > 1032 * b.length) throw new ROJSONError("invalid compressed block");
  const out = new Uint8Array(size);
  let p = 0, q = 0, acc = 0, n = 0, last = 0;
  const refill = () => {
    for (; n <= 24; n += 8) acc |= b[p++] << n;
  };
  const bits = (k) => {
    if (n < k) refill();
    const x = acc & ((1 << k) - 1);
    acc >>>= k;
    n -= k;
    return x;
  };
  const invalid = () => new ROJSONError("invalid compressed block");
  while (!last) {
    last = bits(1);
    const mode = bits(2);
    if (p - (n >> 3) > b.length || mode === 3) throw invalid();
    if (mode === 0) {
      p -= n >> 3;
      acc = n = 0;
      const t = b[p] | (b[p + 1] << 8), complement = b[p + 2] | (b[p + 3] << 8);
      p += 4;
      if (p + t > b.length || t !== (~complement & 0xffff) || q + t > size) throw invalid();
      out.set(b.subarray(p, p + t), q);
      p += t;
      q += t;
      continue;
    }
    let literals, distances;
    if (mode === 1) {
      fixedTables ??= [
        huffman(Uint8Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))),
        huffman(new Uint8Array(32).fill(5))];
      [literals, distances] = fixedTables;
    } else {
      const literalCount = bits(5) + 257, distanceCount = bits(5) + 1, codeLengthCount = bits(4) + 4;
      if (literalCount > 286 || distanceCount > 30) throw invalid();
      const codeLengths = new Uint8Array(19), t = new Uint8Array(literalCount + distanceCount);
      for (let i = 0; i < codeLengthCount; i++) codeLengths[CODE_LENGTH_ORDER[i]] = bits(3);
      const codeTable = huffman(codeLengths, true);
      for (let i = 0; i < t.length;) {
        refill();
        const e = codeTable[acc & (codeTable.length - 1)];
        if (!e) throw invalid();
        bits(e & 15);
        const s = e >> 4;
        if (s < 16) {
          t[i++] = s;
          continue;
        }
        if (s === 16 && !i) throw invalid();
        const x = s === 16 ? t[i - 1] : 0;
        const times = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
        if (i + times > t.length) throw invalid();
        t.fill(x, i, (i += times));
      }
      if (!t[256]) throw invalid();
      literals = huffman(t.subarray(0, literalCount));
      distances = huffman(t.subarray(literalCount));
    }
    const literalMask = literals.length - 1, distanceMask = distances.length - 1;
    for (;;) {
      for (; n <= 24; n += 8) acc |= b[p++] << n;
      let e = literals[acc & literalMask], k = e & 15, s = e >> 4;
      if (!e) throw invalid();
      acc >>>= k;
      n -= k;
      if (s < 256) {
        if (q === size) throw invalid();
        out[q++] = s;
        continue;
      }
      if (s === 256) break;
      s -= 257;
      if (s > 28) throw invalid();
      const t = LENGTH_BASE[s] + bits(LENGTH_EXTRA[s]);
      refill();
      e = distances[acc & distanceMask];
      k = e & 15;
      s = e >> 4;
      if (!e || s > 29) throw invalid();
      acc >>>= k;
      n -= k;
      const d = DISTANCE_BASE[s] + bits(DISTANCE_EXTRA[s]);
      if (d > q || q + t > size) throw invalid();
      if (d >= t) out.copyWithin(q, q - d, q - d + t), (q += t);
      else for (const end = q + t; q < end; q++) out[q] = out[q - d];
    }
    if (p - (n >> 3) > b.length) throw invalid();
  }
  if (q !== size || p - (n >> 3) !== b.length) throw invalid();
  return out;
}

function inflateBlock(b, size) {
  if (!zlib) return inflate(b, size);
  if (size > 1032 * b.length) throw new ROJSONError("invalid compressed block");
  const { buffer, engine } = zlib.inflateRawSync(b, { maxOutputLength: Math.max(size, 1), info: true });
  if (buffer.length !== size || engine.bytesWritten !== b.length) throw new ROJSONError("invalid compressed block");
  return new Uint8Array(buffer.buffer, buffer.byteOffset, size);
}

class Reader {
  constructor(b, quota, typed, compressed = false) {
    this.b = b;
    this.pos = 0;
    this.quota = quota;
    this.typed = typed;
    this.compressed = compressed;
  }
  spend(n) {
    this.quota.values -= n;
    if (this.quota.values < 0) throw new ROJSONError("too many values: above the limit");
  }
  take(n) {
    if (this.pos + n > this.b.length) throw new ROJSONError("truncated data");
    return this.b.subarray(this.pos, (this.pos += n));
  }
  byte() {
    if (this.pos >= this.b.length) throw new ROJSONError("truncated data");
    return this.b[this.pos++];
  }
  varint() {
    let n = 0, m = 1;
    for (let i = 0; i < 7; i++, m *= 128) {
      const b = this.byte();
      n += (b & 127) * m;
      if (b < 128) return n;
    }
    n = BigInt(n);
    for (let d = 49n; d < 70n; d += 7n) {
      const b = this.byte();
      n |= BigInt(b & 127) << d;
      if (b < 128) {
        if (n >> 64n) break;
        return n;
      }
    }
    throw new ROJSONError("varint above 64 bits");
  }
  size() {
    const n = this.varint();
    if (n > MAX_SAFE) throw new ROJSONError("size above the limit");
    return Number(n);
  }
  zigzag() {
    const n = this.varint();
    if (typeof n === "number") return n % 2 ? -(n + 1) / 2 : n / 2;
    return n & 1n ? -((n + 1n) >> 1n) : n >> 1n;
  }
  bytes() {
    return this.take(this.size());
  }
  uints(n) {
    if (n < 2) return n ? [this.varint()] : [];
    const w = this.byte();
    if (!WIDTHS.includes(w)) throw new ROJSONError(`invalid width: ${w}`);
    if (w === 0) return new Uint8Array(n);
    const d = this.take(Math.ceil((n * w) / 8));
    if (w >= 8) return new TYPED_ARRAYS[w](fromPlanes(d, w / 8));
    const out = new Uint8Array(n), p = 8 / w, m = (1 << w) - 1;
    for (let i = 0; i < n; i++) out[i] = (d[(i / p) | 0] >> ((i % p) * w)) & m;
    return out;
  }
  bitmap(n) {
    const d = this.take(Math.ceil(n / 8)), m = new Uint8Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += m[i] = (d[i >> 3] >> (i & 7)) & 1;
    return [m, sum];
  }
  ints(n) {
    if (n < 2) return n ? [toNative(this.zigzag())].map(checkInt64) : [];
    const mode = this.byte();
    if (mode > 1) throw new ROJSONError(`invalid integer mode: ${mode}`);
    const v0 = mode ? this.zigzag() : 0;
    const lo = this.zigzag();
    const u = this.uints(n - mode);
    return fastInts(mode, v0, lo, u, n) ?? exactInts(mode, v0, lo, u);
  }
  sizesAndBlob(n) {
    const sizes = this.uints(n);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(sizes[i]);
    return [sizes, this.take(sum)];
  }
  texts(n) {
    if (n > 1 && this.b[this.pos] === ZERO_TERMINATED) {
      const start = this.pos + 1;
      let end = start;
      for (let i = 0; i < n; i++) {
        end = this.b.indexOf(0, end) + 1;
        if (!end) throw new ROJSONError("truncated data");
      }
      this.pos = end;
      return decoder.decode(this.b.subarray(start, end - 1)).split("\0");
    }
    const [sizes, blob] = this.sizesAndBlob(n), joined = decoder.decode(blob), out = new Array(n);
    if (joined.length === blob.length) {
      for (let i = 0, p = 0; i < n; i++) out[i] = joined.slice(p, (p += Number(sizes[i])));
      return out;
    }
    for (let i = 0, p = 0, u = 0; i < n; i++) {
      const end = p + Number(sizes[i]), start = u;
      if (p < end && (blob[p] & 0xc0) === 0x80) throw new ROJSONError("text starts in the middle of a character");
      for (; p < end; p++) u += ((blob[p] & 0xc0) !== 0x80) + (blob[p] >= 0xf0);
      out[i] = joined.slice(start, u);
    }
    return out;
  }
  chunks(n) {
    const [sizes, blob] = this.sizesAndBlob(n), out = new Array(n);
    for (let i = 0, p = 0; i < n; i++) out[i] = blob.slice(p, (p += Number(sizes[i])));
    return out;
  }
  dates(n) {
    const layout = this.byte(), offset = decoder.decode(this.bytes());
    if (!DATE_LAYOUTS.includes(layout) || !OFFSET_RE.test(offset)) {
      throw new ROJSONError("invalid date layout");
    }
    if (layout === 0 && offset) throw new ROJSONError("date without time cannot have an offset");
    const [min, max] = dateRange(layout & 3).map(toNative), format = dateFormatter(layout, offset);
    return this.ints(n).map((x) => {
      if (x < min || x > max) throw new ROJSONError("date out of range");
      return this.typed ? new Date(format(x)) : format(x);
    });
  }
  *names(n) {
    if (n !== 1) {
      let q = this.size();
      this.spend(q);
      for (; q > 0; q--) yield [decoder.decode(this.bytes()), this.byte()];
      return;
    }
    for (;;) {
      const start = this.pos;
      while (this.b[this.pos] >= 0x20) this.pos++;
      const name = decoder.decode(this.b.subarray(start, this.pos));
      let type = this.byte();
      if (type === RECORD_END) {
        if (name) throw new ROJSONError("field name without a value");
        return;
      }
      if (type === RECORD_BLOCK) {
        type = this.byte();
        if (type >= RECORD_BLOCK) throw new ROJSONError(`unknown type: ${type}`);
        type |= HAS_SIZE | COMPRESSED;
      } else if (type & RECORD_SIZED) {
        type = (type & ~RECORD_SIZED) | HAS_SIZE;
      }
      yield [name, type];
    }
  }
  decompress() {
    const size = this.size();
    this.quota.bytes -= size;
    if (this.quota.bytes < 0) throw new ROJSONError("opened data above the byte limit");
    this.b = inflateBlock(this.b.subarray(this.pos), size);
    this.pos = 0;
    this.compressed = true;
  }
  expectEnd() {
    if (this.pos !== this.b.length) throw new ROJSONError("trailing bytes");
  }
  openBlock(block, type, n, depth) {
    const r = new Reader(block, this.quota, this.typed, this.compressed);
    if (type & COMPRESSED) {
      if (this.compressed) throw new ROJSONError("nested compressed block");
      r.decompress();
    }
    const v = r.fieldValues(type, n, depth);
    r.expectEnd();
    return v;
  }
  fieldValues(type, n, depth) {
    const base = type & ~(HAS_ABSENT | HAS_SIZE | COMPRESSED);
    if (!(type & HAS_ABSENT)) return this.column(n, depth + 1, null, base);
    this.spend(Math.ceil(n / 8));
    const [absent, sum] = this.bitmap(n);
    return expand(absent, this.column(n - sum, depth + 1, null, base), undefined);
  }
  zeroTerminated() {
    const end = this.b.indexOf(0, this.pos);
    if (end < 0) throw new ROJSONError("truncated data");
    const s = decoder.decode(this.b.subarray(this.pos, end));
    this.pos = end + 1;
    return s;
  }
  spendName(name, uses) {
    if (name.length * 3 <= LONG_NAME) return;
    const size = utf8Length(name);
    if (size <= LONG_NAME) return;
    this.quota.bytes -= size * uses;
    if (this.quota.bytes < 0) throw new ROJSONError("field names above the byte limit");
  }
  objects(n, depth, fields) {
    const names = [], cols = [], seen = new Set();
    for (const [name, type] of this.names(n)) {
      if (seen.has(name)) throw new ROJSONError(`repeated field: ${name}`);
      seen.add(name);
      if (n > 1) this.spendName(name, n);
      const wanted = !fields || fields.has(name);
      let v;
      if (type & HAS_SIZE) {
        const block = this.bytes();
        if (!wanted) continue;
        v = this.openBlock(block, type, n, depth);
      } else if (type & COMPRESSED) {
        throw new ROJSONError("compressed block without a size");
      } else if (n === 1 && type === TEXT) {
        this.spend(1);
        v = [this.zeroTerminated()];
      } else {
        v = this.fieldValues(type, n, depth);
      }
      if (!wanted) continue;
      names.push(name);
      cols.push(v);
    }
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const o = {};
      for (let c = 0; c < cols.length; c++) {
        const x = cols[c][i];
        if (x === undefined) continue;
        define(o, names[c], x);
      }
      out[i] = o;
    }
    return out;
  }
  maps(n, depth, fields) {
    const sizes = Array.from(this.uints(n), Number), total = sizes.reduce((s, x) => s + x, 0);
    this.spend(total);
    const type = this.byte();
    const names = TEXT_TYPES.includes(type) ? this.payload(type, total, depth, null) : [null];
    if (names.some((k) => typeof k !== "string")) throw new ROJSONError("field name must be text");
    for (const name of names) this.spendName(name, 1);
    const values = this.column(total, depth + 1, null);
    let p = 0;
    return sizes.map((t) => {
      const start = p;
      p += t;
      if (new Set(names.slice(start, p)).size !== t) throw new ROJSONError("repeated field");
      const o = {};
      for (let i = start; i < p; i++) if (!fields || fields.has(names[i])) define(o, names[i], values[i]);
      return o;
    });
  }
  mixed(n, depth, fields) {
    const q = this.size();
    if (q > n) throw new ROJSONError("too many types in a mixed column");
    const tags = Array.from(this.uints(n), Number), counts = new Array(q).fill(0);
    for (const t of tags) {
      if (t >= q) throw new ROJSONError("index outside the mixed column");
      counts[t]++;
    }
    const parts = counts.map((c) => this.column(c, depth + 1, fields));
    const positions = new Array(q).fill(0);
    return tags.map((t) => parts[t][positions[t]++]);
  }
  column(n, depth, fields, type) {
    if (depth > MAX_DEPTH) throw new ROJSONError(`more than ${MAX_DEPTH} levels`);
    this.spend(n);
    type ??= this.byte();
    if (!(type & HAS_NULL)) return this.payload(type, n, depth, fields);
    const [nulls, sum] = this.bitmap(n);
    return expand(nulls, this.payload(type & ~HAS_NULL, n - sum, depth, fields), null);
  }
  payload(type, n, depth, fields) {
    switch (type) {
      case NULL:
        return new Array(n).fill(null);
      case INT:
        return this.ints(n);
      case FLOAT:
        return Array.from(new Float64Array(fromPlanes(this.take(8 * n), 8)));
      case DECIMAL: {
        const e = this.byte();
        if (e > MAX_SCALE) throw new ROJSONError(`invalid scale: ${e}`);
        const m = 10 ** e;
        return this.ints(n).map((x) => {
          if (typeof x === "bigint") throw new ROJSONError("integer out of range");
          return x / m;
        });
      }
      case TEXT:
        return this.texts(n);
      case DICT: {
        const q = this.size();
        if (q > n) throw new ROJSONError("dictionary larger than its column");
        this.spend(q);
        const type = this.byte();
        if (!SCALAR_TYPES.includes(type)) throw new ROJSONError("dictionary of non-scalar values");
        const unique = this.payload(type, q, depth, null);
        const indices = this.uints(n), out = new Array(n);
        for (let i = 0; i < n; i++) {
          if (indices[i] >= q) throw new ROJSONError("index outside the dictionary");
          const x = unique[Number(indices[i])];
          out[i] = type === DATE && this.typed ? new Date(x) : x;
        }
        return out;
      }
      case BOOL:
        return Array.from(this.bitmap(n)[0], Boolean);
      case LIST: {
        const sizes = Array.from(this.uints(n), Number);
        const v = this.column(sizes.reduce((s, x) => s + x, 0), depth + 1, fields);
        let p = 0;
        return sizes.map((t) => v.slice(p, (p += t)));
      }
      case OBJECT:
        return this.objects(n, depth, fields);
      case MIXED:
        return this.mixed(n, depth, fields);
      case BIGINT:
        return this.texts(n).map((s) => {
          if (s.length > MAX_DIGITS || !/^(?:0|-?[1-9][0-9]*)$/.test(s)) {
            throw new ROJSONError("invalid big integer");
          }
          return toNative(BigInt(s));
        });
      case DATE:
        return this.dates(n);
      case UUID: {
        const d = this.take(16 * n);
        let h = "";
        for (const x of d) h += HEX[x];
        return Array.from({ length: n }, (_, i) => {
          const s = h.slice(32 * i, 32 * i + 32);
          return [s.slice(0, 8), s.slice(8, 12), s.slice(12, 16), s.slice(16, 20), s.slice(20)].join("-");
        });
      }
      case MAP:
        return this.maps(n, depth, fields);
      case BYTES:
        return this.chunks(n);
      case RECORDS:
        if (n > 1) return Array.from({ length: n }, () => this.objects(1, depth, fields)[0]);
      default:
        throw new ROJSONError(`unknown type: ${type}`);
    }
  }
}

function define(o, name, value) {
  if (name !== "__proto__") o[name] = value;
  else Object.defineProperty(o, name, { value, enumerable: true, configurable: true, writable: true });
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const toNative = (x) => (x >= -MAX_SAFE && x <= MAX_SAFE ? Number(x) : x);

function fastInts(mode, v0, lo, u, n) {
  if (typeof u[0] === "bigint") return null;
  const l = Number(lo), out = new Array(n);
  let x = Number(v0);
  if (Math.abs(l) > 2 ** 51 || Math.abs(x) > MAX_SAFE) return null;
  if (mode) out[0] = x;
  for (let i = 0; i < u.length; i++) {
    x = (mode ? x : 0) + (l + u[i]);
    if (Math.abs(x) > MAX_SAFE) return null;
    out[i + mode] = x;
  }
  return out;
}

function exactInts(mode, v0, lo, u) {
  let x = BigInt(v0);
  const out = mode ? [x] : [];
  lo = BigInt(lo);
  for (const d of u) {
    x = (mode ? x : 0n) + lo + BigInt(d);
    out.push(x);
  }
  return out.map((y) => toNative(checkInt64(y)));
}

function checkInt64(x) {
  if (x < I64_MIN || x > I64_MAX) throw new ROJSONError("integer out of range");
  return x;
}

function expand(bitmap, values, marker) {
  const out = new Array(bitmap.length);
  for (let i = 0, j = 0; i < bitmap.length; i++) out[i] = bitmap[i] ? marker : values[j++];
  return out;
}

function revive(owner, key, reviver) {
  const x = owner[key];
  if (typeof x === "object" && x !== null && !(x instanceof Uint8Array) && !(x instanceof Date)) {
    for (const k of Object.keys(x)) {
      const y = revive(x, k, reviver);
      if (y === undefined) delete x[k];
      else define(x, k, y);
    }
  }
  return reviver.call(owner, key, x);
}

/**
 * Converts ROJSON bytes back to the original value.
 * fields: names to open in the outermost object, or list of objects; the others are skipped.
 * typed: dates come back as Date, with millisecond precision.
 * maxValues, maxBytes: limits that depend on the input size by default; raise them for very repetitive data.
 */
export function parse(bytes, reviver = null, { fields = null, typed = false, maxValues, maxBytes } = {}) {
  if (typeof fields === "string") throw new TypeError("fields must be a list of names");
  const b = ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes);
  let value;
  try {
    if (b[0] !== 0x52 || b[1] !== 0x4f || b[2] !== 0x4a) throw new ROJSONError("not a ROJSON document");
    if (b[3] === 0x53) throw new ROJSONError("this is a stream: use readStream");
    if ((b[3] & ~COMPRESSED) !== VERSION) throw new ROJSONError("unsupported format version");
    const end = b.length - 4;
    if (end < 5 || crc32(b.subarray(0, end)) !== new DataView(b.buffer, b.byteOffset).getUint32(end, true)) {
      throw new ROJSONError("checksum mismatch: truncated or corrupted data");
    }
    const quota = {
      values: maxValues ?? Math.min(50_000_000, 262_144 + 8 * b.length),
      bytes: maxBytes ?? Math.min(2 ** 30, 2 ** 24 + 64 * b.length),
    };
    const r = new Reader(b.subarray(4, end), quota, typed);
    if (b[3] & COMPRESSED) r.decompress();
    [value] = r.column(1, 0, fields && new Set(fields));
    r.expectEnd();
  } catch (e) {
    if (e instanceof ROJSONError) throw e;
    throw new ROJSONError(`invalid data: ${e.message}`, { cause: e });
  }
  return reviver ? revive({ "": value }, "", reviver) : value;
}

const STREAM_HEADER = [0x52, 0x4f, 0x4a, 0x53];

/** Writes a stream in blocks: each write(records) returns the bytes to send or append. */
export class StreamWriter {
  #fresh;
  /** append: the target already holds a stream, so only new blocks are written. */
  constructor({ append = false } = {}) {
    this.#fresh = !append;
  }
  write(records) {
    if (!Array.isArray(records)) throw new TypeError("write expects a list of records");
    const block = withSize(stringify(records));
    const out = this.#fresh ? concat([STREAM_HEADER, block]) : block;
    this.#fresh = false;
    return out;
  }
}

/** Reads a stream (Uint8Array, ReadableStream or another iterable of bytes) record by record. */
export async function* readStream(source, options = {}) {
  const maxBytes = options.maxBytes ?? 2 ** 30;
  const whole = source instanceof Uint8Array;
  let parts = [], have = 0, need = 4, started = false;
  for await (const chunk of whole ? [source] : source) {
    parts.push(whole ? chunk : chunk.slice());
    have += chunk.length;
    if (have < need) continue;
    let rest = parts.length > 1 ? concat(parts) : parts[0];
    if (!started) {
      if (STREAM_HEADER.some((x, i) => rest[i] !== x)) throw new ROJSONError("not a ROJSON stream");
      rest = rest.subarray(4);
      started = true;
    }
    for (;;) {
      const sizeEnd = rest.findIndex((x) => x < 128);
      if (sizeEnd > 9 || (sizeEnd < 0 && rest.length > 9)) throw new ROJSONError("varint above 64 bits");
      need = rest.length + 1;
      if (sizeEnd < 0) break;
      const r = new Reader(rest, null), size = r.size();
      if (size > maxBytes) throw new ROJSONError("block above the byte limit");
      need = r.pos + size;
      if (rest.length < need) break;
      const records = parse(r.take(size), null, options);
      if (!Array.isArray(records)) throw new ROJSONError("stream block must be a list");
      yield* records;
      rest = rest.subarray(r.pos);
    }
    parts = [rest];
    have = rest.length;
  }
  if (!started || have) throw new ROJSONError("truncated stream");
}

const isObject = (x) => typeof x === "object" && x !== null && !Array.isArray(x) && !(x instanceof Uint8Array) && !(x instanceof Date);
const escapeToken = (k) => k.replaceAll("~", "~0").replaceAll("/", "~1");

function parsePointer(path) {
  if (path === "") return [];
  if (typeof path !== "string" || path[0] !== "/" || /~(?![01])/.test(path)) {
    throw new SyntaxError(`invalid pointer: ${path}`);
  }
  return path.slice(1).split("/").map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"));
}

function parseIndex(list, k, limit) {
  if (!/^(?:0|[1-9]\d*)$/.test(k) || Number(k) >= limit) throw new RangeError(`no such position: ${k}`);
  return Number(k);
}

function child(x, k) {
  if (Array.isArray(x)) return x[parseIndex(x, k, x.length)];
  if (!isObject(x) || !Object.hasOwn(x, k)) throw new RangeError(`no such field: ${k}`);
  return x[k];
}

/** Value at a JSON Pointer (RFC 6901). Without `fallback`, a missing path throws. */
export function pointer(doc, path, fallback) {
  const parts = parsePointer(path);
  try {
    return parts.reduce(child, doc);
  } catch (e) {
    if (arguments.length > 2 && e instanceof RangeError) return fallback;
    throw e;
  }
}

/** Compares content, ignoring the order of fields. */
export function equals(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return a !== a && b !== b;
  if (Array.isArray(a) || a instanceof Uint8Array) {
    return a.constructor === b.constructor && a.length === b.length && a.every((x, i) => equals(x, b[i]));
  }
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && +a === +b;
  if (!isObject(b)) return false;
  const ks = Object.keys(a);
  return ks.length === Object.keys(b).length && ks.every((k) => Object.hasOwn(b, k) && equals(a[k], b[k]));
}

const MAX_COPIED = 1_000_000;

function countValues(x, limit) {
  const stack = [x];
  let n = 0;
  while (stack.length) {
    const y = stack.pop();
    n += y instanceof Uint8Array ? 1 + (y.length >> 4) : 1;
    if (n > limit) throw new RangeError(`operations copy more than ${MAX_COPIED} values`);
    if (Array.isArray(y)) for (const z of y) stack.push(z);
    else if (isObject(y)) for (const k of Object.keys(y)) stack.push(y[k]);
  }
  return n;
}

/** Applies a JSON Patch (RFC 6902) and returns a new document. Copy operations are limited to a million values in total. */
export function patch(doc, operations) {
  let copied = 0;
  const root = { "": structuredClone(doc) };
  const locate = (path) => {
    const parts = ["", ...parsePointer(path)], k = parts.pop();
    return [parts.reduce(child, root), k];
  };
  const read = (path) => parsePointer(path).reduce(child, root[""]);
  const put = (path, x) => {
    if (path === "") return void (root[""] = x);
    const [owner, k] = locate(path);
    if (Array.isArray(owner)) owner.splice(k === "-" ? owner.length : parseIndex(owner, k, owner.length + 1), 0, x);
    else if (isObject(owner)) define(owner, k, x);
    else throw new RangeError(`not an object or list: ${path}`);
  };
  const take = (path) => {
    if (path === "") throw new RangeError("the root cannot be removed");
    const [owner, k] = locate(path), x = child(owner, k);
    if (Array.isArray(owner)) owner.splice(Number(k), 1);
    else delete owner[k];
    return x;
  };
  for (const o of operations) {
    const { op, path, from } = o;
    if (["add", "replace", "test"].includes(op) && o.value === undefined) throw new SyntaxError(`${op} without a value`);
    if (op === "add") put(path, structuredClone(o.value));
    else if (op === "remove") take(path);
    else if (op === "replace") {
      read(path);
      if (path === "") root[""] = structuredClone(o.value);
      else {
        const [owner, k] = locate(path);
        if (Array.isArray(owner)) owner[Number(k)] = structuredClone(o.value);
        else define(owner, k, structuredClone(o.value));
      }
    } else if (op === "move") {
      if (path.startsWith(`${from}/`)) throw new RangeError("cannot move a value into itself");
      read(from);
      if (from !== path) put(path, take(from));
    } else if (op === "copy") {
      const x = read(from);
      copied += countValues(x, MAX_COPIED - copied);
      put(path, structuredClone(x));
    } else if (op === "test") {
      if (!equals(read(path), o.value)) throw new RangeError(`test failed at ${path}`);
    } else throw new SyntaxError(`unknown operation: ${op}`);
  }
  return root[""];
}

/** JSON Patch (RFC 6902) that turns `a` into `b`. */
export function diff(a, b, base = "") {
  if (equals(a, b)) return [];
  if (isObject(a) && isObject(b)) {
    const at = (k) => `${base}/${escapeToken(k)}`;
    return [
      ...Object.keys(a).filter((k) => !Object.hasOwn(b, k)).map((k) => ({ op: "remove", path: at(k) })),
      ...Object.keys(b).flatMap((k) => (Object.hasOwn(a, k) ? diff(a[k], b[k], at(k)) : [{ op: "add", path: at(k), value: b[k] }])),
    ];
  }
  if (!Array.isArray(a) || !Array.isArray(b)) return [{ op: "replace", path: base, value: b }];
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && start < endB && equals(a[start], b[start])) start++;
  while (endA > start && endB > start && equals(a[endA - 1], b[endB - 1])) endA--, endB--;
  const out = [], common = Math.min(endA, endB);
  for (let i = start; i < common; i++) out.push(...diff(a[i], b[i], `${base}/${i}`));
  for (let i = endA - 1; i >= common; i--) out.push({ op: "remove", path: `${base}/${i}` });
  for (let i = common; i < endB; i++) out.push({ op: "add", path: `${base}/${i}`, value: b[i] });
  return out;
}

/** Applies a JSON Merge Patch (RFC 7396) and returns a new document: null removes the field. */
export function mergePatch(doc, change) {
  if (!isObject(change)) return structuredClone(change);
  const out = {};
  if (isObject(doc)) for (const k of Object.keys(doc)) define(out, k, doc[k]);
  for (const k of Object.keys(change)) {
    if (change[k] === null) delete out[k];
    else define(out, k, mergePatch(Object.hasOwn(out, k) ? out[k] : undefined, change[k]));
  }
  return out;
}

/** JSON Merge Patch that turns `a` into `b`. Throws if `b` has a null field, which the format cannot express. */
export function mergeDiff(a, b) {
  if (!isObject(b)) return b;
  const out = {}, from = isObject(a) ? a : {};
  for (const k of Object.keys(from)) if (!Object.hasOwn(b, k)) define(out, k, null);
  for (const k of Object.keys(b)) {
    if (b[k] === null) {
      if (from[k] === null && Object.hasOwn(from, k)) continue;
      throw new TypeError(`a merge patch cannot set ${k} to null; use diff`);
    }
    const exists = Object.hasOwn(from, k);
    if (!exists || !equals(from[k], b[k])) define(out, k, mergeDiff(exists ? from[k] : undefined, b[k]));
  }
  return out;
}

const MESSAGE_KEY = "rojson-blobs", MIN_BLOB_SIZE = 1024;
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

async function sha256(b) {
  if (!globalThis.crypto?.subtle) throw new Error("sending by hash needs crypto.subtle: use HTTPS or localhost");
  return new Uint8Array(await crypto.subtle.digest("SHA-256", b));
}

/** Some blobs are missing. hashes: the ones to request from the sender. */
export class MissingBlobsError extends Error {
  name = "MissingBlobsError";
  constructor(hashes) {
    super(`${hashes.length} missing blobs`);
    this.hashes = hashes;
  }
}

async function mapBytes(x, f) {
  if (x instanceof Uint8Array) return f(x);
  if (typeof x !== "object" || x === null) return x;
  for (const k of Object.keys(x)) {
    if (typeof x[k] === "object" && x[k] !== null) define(x, k, await mapBytes(x[k], f));
  }
  return x;
}

function openMessage(bytes, options) {
  const m = parse(bytes, null, options);
  if (!isObject(m) || m[MESSAGE_KEY] !== 1) throw new ROJSONError("not a message written by pack");
  return m;
}

async function blobsByHash(m) {
  const blobs = m.blobs ?? [], out = new Map();
  if (!Array.isArray(blobs) || !blobs.every((b) => b instanceof Uint8Array)) throw new ROJSONError("invalid blobs in the message");
  for (const b of blobs) out.set(hex(await sha256(b)), b);
  return out;
}

/**
 * Like stringify, but each Uint8Array of minSize bytes or more travels as a 32-byte hash.
 * store: a Map, or any object with get and set, which may return promises.
 * known: hashes the receiver already has. When given, all other blobs travel with the document.
 */
export async function pack(value, store, { known = null, minSize = MIN_BLOB_SIZE, replacer = null } = {}) {
  const receiverHas = known && new Set(known), attached = new Map();
  const doc = await mapBytes(parse(stringify(value, replacer, { compress: false })), async (b) => {
    if (b.length < minSize) return concat([[0], b]);
    const h = await sha256(b), name = hex(h);
    if (!(await store.get(name))) await store.set(name, b);
    if (receiverHas && !receiverHas.has(name)) attached.set(name, b);
    return concat([[1], h]);
  });
  return stringifyAsync({ [MESSAGE_KEY]: 1, doc, ...(attached.size && { blobs: [...attached.values()] }) });
}

/**
 * Opens what pack wrote and saves the attached blobs in store. If any is missing, throws MissingBlobsError:
 * request e.hashes from the sender, pass the answer to addBlobs and call unpack again.
 */
export async function unpack(bytes, store, { typed, maxValues, maxBytes } = {}) {
  const m = openMessage(bytes, { typed, maxValues, maxBytes });
  if (!Object.hasOwn(m, "doc")) throw new ROJSONError("message without a document");
  const attached = await blobsByHash(m), seen = new Map(), inline = new Map(), missing = [];
  const find = async (name) => {
    if (!attached.has(name)) return (await store.get(name)) ?? null;
    await store.set(name, attached.get(name));
    return attached.get(name);
  };
  const doc = await mapBytes(m.doc, async (b) => {
    if (b[0] === 0) {
      if (!inline.has(b)) inline.set(b, b.slice(1));
      return inline.get(b);
    }
    if (b[0] !== 1 || b.length !== 33) throw new ROJSONError("invalid blob hash");
    const name = hex(b.subarray(1));
    if (!seen.has(name)) {
      seen.set(name, await find(name));
      if (seen.get(name) === null) missing.push(name);
    }
    return seen.get(name);
  });
  if (missing.length) throw new MissingBlobsError(missing);
  return doc;
}

/** Answers a request for blobs. Hashes that store does not have are left out. */
export async function packBlobs(hashes, store) {
  const blobs = [];
  for (const h of new Set(hashes)) {
    const b = typeof h === "string" ? await store.get(h) : null;
    if (b) blobs.push(b);
  }
  return stringifyAsync({ [MESSAGE_KEY]: 1, blobs });
}

/** Saves in store the blobs written by packBlobs. */
export async function addBlobs(bytes, store, { maxValues, maxBytes } = {}) {
  for (const [name, b] of await blobsByHash(openMessage(bytes, { maxValues, maxBytes }))) await store.set(name, b);
}

/** Blobs kept by the browser between visits. */
export function blobCache(name = "rojson-blobs") {
  const url = (h) => `/${name}/${h}`;
  return {
    async get(h) {
      const r = await (await caches.open(name)).match(url(h));
      return r && new Uint8Array(await r.arrayBuffer());
    },
    async set(h, b) {
      await (await caches.open(name)).put(url(h), new Response(b));
    },
  };
}

export default {
  stringify, stringifyAsync, parse, StreamWriter, readStream, pointer, equals, patch, diff, mergePatch, mergeDiff,
  pack, unpack, packBlobs, addBlobs, blobCache,
};
