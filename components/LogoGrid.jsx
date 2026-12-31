import { fill } from "../lib/messages.mjs";

const FORMATS = ["svg", "png"];

/** Preview and downloads of each version of the logo, keyed by file name. */
export default function LogoGrid({ versions, download }) {
  return (
    <ul className="logos">
      {Object.entries(versions).map(([file, [name, use]]) => (
        <li key={file}>
          <div className={file.endsWith("white") ? "on-dark" : undefined}>
            <img src={`/brand/svg/${file}.svg`} alt="ROJSON" width="3000" height="451" />
          </div>
          <b>{name}</b>
          <span>{use}</span>
          <p>
            {FORMATS.map((format) => (
              <a key={format} href={`/brand/${format}/${file}.${format}`} download aria-label={fill(download, { name, format: format.toUpperCase() })}>
                {format.toUpperCase()}
              </a>
            ))}
          </p>
        </li>
      ))}
    </ul>
  );
}
