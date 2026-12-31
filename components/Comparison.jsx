import RichText from "./RichText";

/** A table that sets JSON and ROJSON side by side. The ROJSON column is one band, from the first row to the last. */
export default function Comparison({ head: [topic, json, rojson], rows }) {
  return (
    <div className="comparison">
      <i className="comparison-band" aria-hidden="true" />
      <table>
        <thead><tr><td>{topic}</td><th scope="col">{json}</th><th scope="col">{rojson}</th></tr></thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row"><div><RichText>{name}</RichText></div></th>
              {cells.map((cell, i) => <td key={i}><div><RichText>{cell}</RichText></div></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
