import { SPEC_ANCHORS } from "../content/pages.mjs";
import Comparison from "./Comparison";
import RichText from "./RichText";
import Table from "./Table";

/** Section titles of the specification, as [anchor, title]. The anchors are the same in every language. */
export function specSections(markdown) {
  const titles = [...markdown.matchAll(/^## (.*)$/gm)].map((m) => m[1]);
  if (titles.length !== SPEC_ANCHORS.length) {
    throw new Error(`the specification has ${titles.length} sections and SPEC_ANCHORS has ${SPEC_ANCHORS.length}`);
  }
  return titles.map((title, i) => [SPEC_ANCHORS[i], title]);
}

function List({ lines }) {
  const items = [];
  for (const line of lines) {
    if (/^\s/.test(line)) items.at(-1).nested.push(line.trim());
    else items.push({ text: line.replace(/^(- |\d+\. )/, ""), nested: [] });
  }
  const Tag = lines[0].startsWith("- ") ? "ul" : "ol";
  return (
    <Tag>
      {items.map((x, i) => <li key={i}><RichText>{x.text}</RichText>{x.nested.length > 0 && <List lines={x.nested} />}</li>)}
    </Tag>
  );
}

export default function Markdown({ children }) {
  const anchors = new Map(specSections(children).map(([id, title]) => [title, id]));
  return children.trim().split(/\n\s*\n/).map((block, i) => {
    const lines = block.split("\n");
    if (lines[0].startsWith("# ")) return null;
    if (lines[0].startsWith("## ")) {
      const title = lines[0].slice(3);
      return <h2 key={i} id={anchors.get(title)}>{title}</h2>;
    }
    if (lines[0].startsWith("|")) {
      const [head, , ...rows] = lines.map((x) => x.split("|").slice(1, -1).map((c) => c.trim()));
      const Tag = head[1] === "JSON" && head[2] === "ROJSON" ? Comparison : Table;
      return <Tag key={i} head={head} rows={rows} />;
    }
    if (/^(- |\d+\. )/.test(lines[0])) return <List key={i} lines={lines} />;
    return <p key={i}><RichText>{lines.join(" ")}</RichText></p>;
  });
}
