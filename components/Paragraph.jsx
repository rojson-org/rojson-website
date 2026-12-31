import RichText from "./RichText";

export default function Paragraph({ children, className }) {
  return <p className={className}><RichText>{children}</RichText></p>;
}
