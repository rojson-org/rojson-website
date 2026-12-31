"use client";
import { useSyncExternalStore } from "react";

const KEY = "motion", CHANGED = "motionchange";

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** The site is animated unless the visitor turned the animation off with the button in the footer. */
export function isStill() {
  return (document.documentElement.dataset.motion ?? saved()) === "off";
}

export function setMotion(on) {
  const choice = on ? "on" : "off";
  document.documentElement.dataset.motion = choice;
  try { localStorage.setItem(KEY, choice); } catch {}
  dispatchEvent(new Event(CHANGED));
}

function subscribe(update) {
  addEventListener(CHANGED, update);
  return () => removeEventListener(CHANGED, update);
}

/** The same answer as `isStill`, for components. It is null on the server. */
export const useStill = () => useSyncExternalStore(subscribe, isStill, () => null);
