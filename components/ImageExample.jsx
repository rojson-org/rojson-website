"use client";
import { useEffect, useState } from "react";
import { toBase64, toWebp } from "../lib/image.mjs";
import { fill } from "../lib/messages.mjs";
import Converter from "./Converter";
import { useLocale } from "./Locale";
import RichText from "./RichText";

const MAX_SIZE = 1 << 20;
const ORIGINAL = 0, LOSSLESS = 1, LOSSY = 2;

const download = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status);
  return response.blob();
};

/** The image in the chosen mode, as JSON, and the texts that explain what was done. */
async function prepare({ file, isSample }, mode, t, number) {
  const candidate = isSample && mode === LOSSLESS ? await download("/rojson.webp") : null;
  const webp = mode === ORIGINAL ? null : await toWebp(file, mode === LOSSY, candidate);
  const chosen = webp ?? file, name = webp ? `${file.name.replace(/\.\w+$/, "")}.webp` : file.name;
  const image = toBase64(new Uint8Array(await chosen.arrayBuffer()));
  const original = mode === LOSSLESS ? t.originalSamePixels : t.original;
  return {
    json: JSON.stringify({ name, type: chosen.type, image }, null, 2),
    source: webp ? fill(original, { count: number(file.size) }) : null,
    notice: webp || mode === ORIGINAL ? null : mode === LOSSLESS ? t.noLosslessGain : t.noLossyGain,
  };
}

export default function ImageExample({ t }) {
  const texts = t.image, { number } = useLocale();
  const [input, setInput] = useState(null);
  const [mode, setMode] = useState(ORIGINAL);
  const [ready, setReady] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let active = true;
    download("/rojson.png").then(
      (x) => active && setInput((current) => current ?? { file: new File([x], "rojson.png", { type: "image/png" }), isSample: true }),
      () => active && setNotice(texts.loadFailed));
    return () => { active = false; };
  }, [texts]);

  useEffect(() => {
    if (!input) return undefined;
    let active = true;
    prepare(input, mode, texts, number).then(
      (x) => active && (setReady(x), setNotice(x.notice)),
      () => active && setNotice(texts.openFailed));
    return () => { active = false; };
  }, [input, mode, texts, number]);

  const choose = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setNotice(texts.notAnImage);
    if (file.size > MAX_SIZE) return setNotice(texts.tooLarge);
    setInput({ file, isSample: false });
  };

  return (
    <>
      <p><RichText>{texts.intro}</RichText></p>
      <div className="choices" role="group" aria-label={texts.mode}>
        {texts.modes.map((x, i) => <button key={x} type="button" aria-pressed={i === mode} onClick={() => setMode(i)}>{x}</button>)}
      </div>
      <p className="picker">
        <label className="button">{texts.choose}<input type="file" accept="image/*" onChange={choose} /></label>
        <span role="status"><RichText>{notice ?? texts.privacy}</RichText></span>
      </p>
      {ready && <Converter key={ready.json} t={t} initial={ready.json} editable withImage source={ready.source} />}
    </>
  );
}
