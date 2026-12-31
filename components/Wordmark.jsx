import letters from "../content/wordmark.json";

/** The ROJSON wordmark, with one path for each letter. */
export default function Wordmark({ className }) {
  return (
    <svg className={className} viewBox="50 62 2900 342" role="img" aria-label="ROJSON" fill="currentColor" fillRule="evenodd">
      {letters.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
