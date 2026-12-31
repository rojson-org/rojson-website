"use client";
import { PACKAGES } from "../content/links.mjs";
import { fill } from "../lib/messages.mjs";
import { useLocale } from "./Locale";
import RichText from "./RichText";

export default function Package({ id }) {
  const { ui } = useLocale(), { name, registry, link } = PACKAGES[id];
  return <RichText>{fill(ui.package, { package: link ? `[\`${name}\`](${link})` : `\`${name}\``, registry })}</RichText>;
}
