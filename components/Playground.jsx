"use client";
import { useState } from "react";
import { pretty, SAMPLES } from "../lib/samples.mjs";
import Converter from "./Converter";
import ImageExample from "./ImageExample";

export default function Playground({ t }) {
  const names = Object.entries(t.sampleNames);
  const [selected, select] = useState(names[0][0]);
  return (
    <>
      <div className="choices" role="group" aria-label={t.samples}>
        {names.map(([id, name]) => <button key={id} type="button" aria-pressed={id === selected} onClick={() => select(id)}>{name}</button>)}
      </div>
      {selected === "image" ? <ImageExample t={t} /> : <Converter key={selected} t={t} initial={pretty(SAMPLES[selected])} editable />}
    </>
  );
}
