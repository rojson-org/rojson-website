import SiteLink from "./SiteLink";

const MARKUP = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/;

/** Text with `code`, **bold** and [links](/path). */
export default function RichText({ children }) {
  return String(children).split(MARKUP).map((s, i) => {
    if (i % 2 === 0) return s;
    if (s[0] === "`") return <code key={i}>{s.slice(1, -1)}</code>;
    if (s[0] === "*") return <strong key={i}>{s.slice(2, -2)}</strong>;
    const [, label, href] = s.match(/^\[(.+)\]\((.+)\)$/);
    return <SiteLink key={i} href={href}><RichText>{label}</RichText></SiteLink>;
  });
}
