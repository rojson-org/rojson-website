"use client";
import Link from "next/link";
import { useLocale } from "./Locale";

/** Link that keeps the language on pages of the site and downloads files. */
export default function SiteLink({ href, ...props }) {
  const { path } = useLocale();
  if (/^(https?:|#)/.test(href)) return <a href={href} {...props} />;
  if (/\.\w+$/.test(href)) return <a href={href} download {...props} />;
  return <Link href={path(href)} {...props} />;
}
