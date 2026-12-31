"use client";
import { useEffect } from "react";
import { isStill, setMotion, useStill } from "../lib/motion.mjs";
import { useLocale } from "./Locale";

/** Turns the animation of the site off, or on again. */
export default function MotionSwitch() {
  const { ui } = useLocale();
  const still = useStill();
  useEffect(() => { document.documentElement.dataset.still = String(isStill()); }, [still]);
  if (still === null) return null;
  return <button type="button" className="motion-switch" onClick={() => setMotion(still)}>{still ? ui.playMotion : ui.stopMotion}</button>;
}
