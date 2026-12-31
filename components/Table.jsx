import RichText from "./RichText";

const cell = (x) => (typeof x === "string" ? <RichText>{x}</RichText> : x);

/** Cells are rich text or elements. Columns from `numericFrom` on are aligned as numbers. */
export default function Table({ head, rows, numericFrom = Infinity, highlight = () => false }) {
  const align = (i) => (i >= numericFrom ? "numeric" : undefined);
  return (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((x, i) => <th key={i} className={align(i)}>{cell(x)}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, j) => (
            <tr key={j} className={highlight(row) ? "highlight" : undefined}>
              {row.map((x, i) => <td key={i} data-label={head[i]} className={align(i)}>{cell(x)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
