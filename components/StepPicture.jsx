const FIELDS = ["id", "name", "age", "occupation"];
const RECORDS = [[1, "Rodolfo", 73, "Construction"], [2, "Amelia", 61, "Engineering"], [3, "Ines", 63, "Finance"], [4, "Yuki", 59, "Design"], [5, "Felix", 32, "Construction"], [6, "Lena", 59, "IT"], [7, "Oscar", 38, "Finance"]];
const IN_ORDER = FIELDS.map((_, i) => RECORDS.map((record) => record[i]));
const REDUCED = [[1, "+1", "x180"], IN_ORDER[1], IN_ORDER[2], [...new Set(IN_ORDER[3])]];
const COLUMNS = { 1: IN_ORDER, 2: REDUCED, 3: REDUCED };

/** A still picture of one step, for when the scene does not move. The last step has the squares instead. */
export default function StepPicture({ step }) {
  if (!step) {
    return (
      <div className="picture picture-json" aria-hidden="true">
        {RECORDS.map((record) => (
          <div key={record[0]}>{"{ "}{FIELDS.map((field, i) => <span key={field}><mark>{field}</mark>: {record[i]}{i < 3 ? ", " : " }"}</span>)}</div>
        ))}
      </div>
    );
  }
  if (!COLUMNS[step]) return null;
  return (
    <div className="picture picture-columns" aria-hidden="true">
      {FIELDS.map((field, i) => (
        <div key={field} className={step === 3 && field !== "age" ? "off" : undefined}><mark>{field}</mark>{COLUMNS[step][i].map((value, row) => <span key={row}>{value}</span>)}</div>
      ))}
    </div>
  );
}
