import { DEFAULT_LOCALE, LOCALES } from "./content/locales.mjs";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const prefix = `/${DEFAULT_LOCALE.code}`;
const prefixed = LOCALES.filter((x) => x !== DEFAULT_LOCALE).map((x) => `${x.code}(?:/|$)`).join("|");

/** @type {import("next").NextConfig} */
export default {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  experimental: { globalNotFound: true },
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  redirects: async () => [
    { source: prefix, destination: "/", permanent: true },
    { source: `${prefix}/:path+`, destination: "/:path+", permanent: true },
  ],
  rewrites: async () => ({
    afterFiles: [
      { source: "/", destination: prefix },
      { source: `/:path((?!${prefixed}).+)`, destination: `${prefix}/:path` },
    ],
  }),
};
