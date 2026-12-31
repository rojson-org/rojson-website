"use client";
import { useEffect, useId, useRef, useState } from "react";
import { countNames, describeBytes } from "../lib/byte-view.mjs";
import { fromBase64, toBase64 } from "../lib/image.mjs";
import { fill, plural } from "../lib/messages.mjs";
import ROJSON from "../public/rojson.mjs";
import { useLocale } from "./Locale";

const MAX_PARTS = 260;
const TEXT_KINDS = ["name", "text", "signature"];

function highlight(json) {
  const out = [], tokens = /("(?:[^"\\]|\\.)*")(?=\s*:)|"(?:[^"\\]|\\.)*"|-?\d[\d.eE+-]*/g;
  let end = 0;
  for (const m of json.slice(0, 60000).matchAll(tokens)) {
    const kind = m[1] ? "name" : m[0][0] === '"' ? null : "number";
    if (!kind) continue;
    out.push(json.slice(end, m.index), <span key={m.index} className={kind}>{m[0]}</span>);
    end = m.index + m[0].length;
  }
  out.push(json.slice(end), "\n");
  return out;
}

async function zlibSize(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return (await new Response(stream).arrayBuffer()).byteLength;
}

/** Bytes needed to send the value to someone who already has its image. */
async function resendSize(value, t) {
  const sender = new Map(), receiver = new Map();
  await ROJSON.unpack(await ROJSON.pack(value, sender, { known: [] }), receiver);
  const second = await ROJSON.pack(value, sender, { known: receiver.keys() });
  if (!ROJSON.equals(await ROJSON.unpack(second, receiver), value)) throw new Error(t.failedResend);
  return second.length;
}

function withImageBytes(value, t) {
  if (typeof value?.image !== "string") throw new Error(t.missingImage);
  const image = fromBase64(value.image);
  if (!image) throw new Error(t.invalidImage);
  return { ...value, image };
}

async function convert(text, withImage, t, number) {
  const parsed = JSON.parse(text), value = withImage ? withImageBytes(parsed, t) : parsed;
  const uncompressed = ROJSON.stringify(value, null, { compress: false });
  const rojson = await ROJSON.stringifyAsync(value);
  const json = new TextEncoder().encode(JSON.stringify(parsed));
  const parts = describeBytes(uncompressed, t.bytes);
  const show = ({ start, end, kind }) => {
    const bytes = uncompressed.subarray(start, Math.min(end, start + 120)), hidden = end - start - bytes.length;
    const shown = TEXT_KINDS.includes(kind) ? new TextDecoder().decode(bytes).replace(/\ufffd+$/, "")
      : Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join(" ");
    return hidden > 0 ? `${shown} ${fill(t.moreBytes, { count: number(hidden) })}` : shown;
  };
  return {
    parts: parts.slice(0, MAX_PARTS).map((x) => ({ ...x, shown: show(x) })),
    hiddenParts: parts.length - MAX_PARTS,
    jsonNames: countNames(parsed),
    rojsonNames: parts.filter((x) => x.kind === "name").length,
    sizes: [
      ["json", json.length], ["zlib", await zlibSize(json)],
      ["uncompressed", uncompressed.length, "ours"], ["rojson", rojson.length, "ours"],
      ...(withImage ? [["resend", await resendSize(value, t), "ours"]] : []),
    ],
    image: withImage && { received: ROJSON.parse(rojson), sent: parsed.image, fileSize: rojson.length },
  };
}

function RebuiltImage({ t, received, sent, fileSize, source }) {
  const { number } = useLocale();
  const [url, setUrl] = useState(null);
  const [dimensions, setDimensions] = useState(null);
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([received.image], { type: received.type }));
    setUrl(u);
    setDimensions(null);
    return () => URL.revokeObjectURL(u);
  }, [received]);
  const showDimensions = ({ target }) => setDimensions(fill(t.dimensions, { width: target.naturalWidth, height: target.naturalHeight }));
  return (
    <figure className="rebuilt">
      {url && <img src={url} alt={fill(t.alt, { name: received.name })} onLoad={showDimensions} onError={() => setDimensions(t.unreadable)} />}
      <figcaption>
        <b>{t.rebuilt}</b>
        <span>{fill(t.received, { image: number(received.image.length), file: number(fileSize) })}</span>
        <span>{toBase64(received.image) === sent ? t.identical : t.different}</span>
        {source && <span>{source}</span>}
        <span>{dimensions}</span>
      </figcaption>
    </figure>
  );
}

/** JSON on the left, the same data in ROJSON on the right, and the size of each version below. */
export default function Converter({ t, initial, editable = false, withImage = false, source = null }) {
  const { tag, number } = useLocale();
  const id = useId(), mirror = useRef(null);
  const [text, setText] = useState(initial);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [selected, select] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => convert(text, withImage, t, number).then(
      (x) => active && (setResult(x), setError(null), select(null)),
      (e) => active && setError(e.message)), 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [text, withImage, t, number]);

  const part = result?.parts[selected];
  const explain = ({ start, end, text: s }) => fill(end - start === 1 ? t.oneByte : t.manyBytes,
    { start: number(start), end: number(end - 1), text: s[0].toUpperCase() + s.slice(1) });
  const largest = result && Math.max(...result.sizes.map(([, size]) => size));
  const names = (n) => plural(tag, t.namesWritten, n);
  return (
    <div>
      <div className={editable ? "converter" : "converter read-only"}>
        <div className="side">
          <div className="side-title">
            <b>{editable ? <label htmlFor={id}>JSON</label> : "JSON"}</b><span>{result && names(result.jsonNames)}</span>
          </div>
          <div className="editor">
            <pre ref={mirror} aria-hidden={editable || undefined}>{highlight(text)}</pre>
            {editable && (
              <textarea id={id} spellCheck={false} autoCapitalize="off" value={text} onChange={(e) => setText(e.target.value)}
                onScroll={(e) => { mirror.current.scrollTop = e.target.scrollTop; }} />
            )}
          </div>
        </div>
        <div className="side">
          <div className="side-title"><b>ROJSON</b><span>{result && names(result.rojsonNames)}</span></div>
          <div className="bytes">
            {result?.parts.map((x, i) => (
              <button key={x.start} type="button" className={x.kind} title={x.text} aria-pressed={i === selected} onClick={() => select(i)}>{x.shown}</button>
            ))}
            {result?.hiddenParts > 0 && fill(t.moreParts, { count: number(result.hiddenParts) })}
          </div>
        </div>
      </div>
      <p className={error ? "explanation error" : "explanation"} role="status">
        {error ? fill(t.invalidJson, { error }) : part ? explain(part) : t.instructions}
      </p>
      <ul className="sizes">
        {result?.sizes.map(([key, size, kind]) => (
          <li key={key} className={kind}>
            <span>{t.sizes[key]}</span><i style={{ "--share": (100 * size) / largest }} /><b>{fill(t.size, { count: number(size) })}</b>
          </li>
        ))}
      </ul>
      {!error && result?.image && <RebuiltImage t={t.image} source={source} {...result.image} />}
    </div>
  );
}
