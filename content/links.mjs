export const VERSION = "0.5.0";
export const SERIES = "0.5";
export const SITE_URL = "https://rojson.org";

export const PACKAGES = {
  php: { name: "rojson/rojson", registry: "Packagist", link: "https://packagist.org/packages/rojson/rojson" },
  extension: { name: "rojson/extension", registry: "Packagist", link: "https://packagist.org/packages/rojson/extension" },
  docker: { name: "rojson/php", registry: "Docker Hub", link: "" },
  python: { name: "pyrojson", registry: "PyPI", link: "https://pypi.org/project/pyrojson/" },
  javascript: { name: "@rojson-org/rojson", registry: "npm", link: "https://www.npmjs.com/package/@rojson-org/rojson" },
  java: { name: "org.rojson:rojson", registry: "Maven Central", link: "" },
  dotnet: { name: "Rojson", registry: "NuGet", link: "" },
  go: { name: "github.com/rojson-org/rojson-go", registry: "pkg.go.dev", link: "" },
  ruby: { name: "rojson", registry: "RubyGems", link: "" },
  dart: { name: "rojson", registry: "pub.dev", link: "" },
  swift: { name: "github.com/rojson-org/rojson-swift", registry: "Swift Package Manager", link: "" },
  cpp: { name: "rojson", registry: "Conan Center", link: "" },
  rust: { name: "rojson", registry: "crates.io", link: "https://crates.io/crates/rojson" },
};

export const SOURCE_CODE = "https://github.com/rojson-org/rojson";
export const BENCHMARKS = "https://github.com/rojson-org/rojson-benchmarks";
export const PIE = "https://github.com/php/pie";
export const REPORT_VULNERABILITY = "https://github.com/rojson-org/rojson/security/advisories/new";
export const CDN = `https://cdn.jsdelivr.net/npm/${PACKAGES.javascript.name}@${VERSION}/rojson.mjs`;
