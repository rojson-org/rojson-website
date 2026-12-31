import RichText from "./RichText";

export default function BulletList({ items, ordered = false }) {
  const Tag = ordered ? "ol" : "ul";
  return <Tag>{items.map((x) => <li key={x}><RichText>{x}</RichText></li>)}</Tag>;
}
