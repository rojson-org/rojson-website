import Code from "./Code";

export default function SideBySide({ python, javascript }) {
  return (
    <div className="pair">
      <Code title="Python">{python}</Code>
      {javascript && <Code title="JavaScript">{javascript}</Code>}
    </div>
  );
}
