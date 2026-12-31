"use client";
import { createContext, useContext, useMemo } from "react";
import { localePath } from "../lib/paths.mjs";

const Locale = createContext(null);

export function LocaleProvider({ lang, tag, ui, children }) {
  const value = useMemo(() => ({
    lang, tag, ui,
    path: (path) => localePath(lang, path),
    number: (n) => n.toLocaleString(tag),
  }), [lang, tag, ui]);
  return <Locale value={value}>{children}</Locale>;
}

export const useLocale = () => useContext(Locale);
