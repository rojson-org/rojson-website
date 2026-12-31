/** Blocks in the order they appear in the file, as [content, caption]. `kinds` styles each one: key, optional or note. */
export default function Diagram({ blocks, kinds = [] }) {
  return (
    <ol className="diagram">
      {blocks.map(([content, caption], i) =>
        kinds[i] === "note" ? <li key={i} className="note">{content}</li>
          : <li key={i} className={kinds[i]}><b>{content}</b><span>{caption}</span></li>)}
    </ol>
  );
}
