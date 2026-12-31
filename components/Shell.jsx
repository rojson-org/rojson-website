import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import localFont from "next/font/local";
import { SERIES, SOURCE_CODE } from "../content/links.mjs";
import { fill } from "../lib/messages.mjs";
import BackToTop from "./BackToTop";
import { LocaleProvider } from "./Locale";
import Menu from "./Menu";
import Motion from "./Motion";
import MotionSwitch from "./MotionSwitch";
import RichText from "./RichText";
import SiteLink from "./SiteLink";
import Wordmark from "./Wordmark";
import "../app/globals.css";

const sans = localFont({ src: "../app/archivo.woff2", weight: "100 900", variable: "--font-sans", declarations: [{ prop: "font-stretch", value: "62% 125%" }] });
const mono = localFont({ src: "../app/red-hat-mono.woff2", weight: "300 700", variable: "--font-mono" });

/** The whole document around a page: header, menu and footer. */
export default function Shell({ lang, tag, ui, children, switcher = true }) {
  return (
    <html lang={tag} data-scroll-behavior="smooth" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <LocaleProvider lang={lang} tag={tag} ui={ui}>
          <a className="skip" href="#content">{ui.skipToContent}</a>
          <header>
            <SiteLink className="brand" href="/"><Wordmark /></SiteLink>
            <Menu switcher={switcher} />
          </header>
          <main id="content">{children}</main>
          <footer>
            <Wordmark className="footer-mark" />
            <p>{fill(ui.footer.version, { series: SERIES })}</p>
            <p><RichText>{ui.footer.description}</RichText>{SOURCE_CODE && <> <a href={SOURCE_CODE}>{ui.footer.sourceCode}</a></>}</p>
            <MotionSwitch />
          </footer>
          <BackToTop />
          <Motion />
        </LocaleProvider>
        {process.env.VERCEL && <><Analytics /><SpeedInsights /></>}
      </body>
    </html>
  );
}
