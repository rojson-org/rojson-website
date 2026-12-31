import { copyFileSync, cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const local = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const COPIES = [
  ["rojson/spec/SPEC.md", "content/spec.en.md"],
  ["rojson/examples/data/people.json", "content/people.json"],
  ["rojson/packages/javascript/rojson.mjs", "public/rojson.mjs"],
  ["rojson/spec/conformance.json", "public/conformance.json"],
  ["rojson-benchmarks/results.json", "content/measurements.json"],
  ["rojson-benchmarks/samples.json", "content/samples.json"],
];
const EXAMPLES = {
  php: ["public/index.php", "laravel.php", "client.php", "composer.json", "apache.conf", "Dockerfile"],
  python: ["server.py", "client.py", "requirements.txt", "Dockerfile"],
  javascript: ["server.js", "client.js", "package.json", "Dockerfile"],
  typescript: ["order.ts", "server.ts", "client.ts", "package.json", "tsconfig.json", "Dockerfile"],
  kotlin: [
    "src/main/kotlin/shop/Order.kt", "src/main/kotlin/shop/Server.kt", "src/main/kotlin/shop/Client.kt",
    "build.gradle.kts", "settings.gradle.kts", "Dockerfile",
  ],
  java: [
    "src/main/java/shop/Order.java", "src/main/java/shop/Server.java", "src/main/java/shop/Client.java",
    "pom.xml", "src/main/resources/application.properties", "Dockerfile",
  ],
  dotnet: ["Program.cs", "client.cs", "shop.csproj", "Dockerfile"],
  go: ["server/main.go", "client/main.go", "go.mod", "Dockerfile"],
  ruby: ["server.rb", "rails.rb", "client.rb", "Gemfile", "config.ru", "puma.rb", "Dockerfile"],
  dart: ["bin/server.dart", "bin/client.dart", "pubspec.yaml", "Dockerfile"],
  swift: ["Sources/Client/Order.swift", "Sources/Client/Shop.swift", "Sources/Client/main.swift", "Package.swift", "Dockerfile"],
  cpp: ["client.cpp", "CMakeLists.txt", "conanfile.txt", "Dockerfile"],
  rust: ["src/main.rs", "src/bin/client.rs", "Cargo.toml", "Dockerfile"],
};

if (existsSync(local("../rojson/spec/SPEC.md"))) {
  const found = COPIES.filter(([from]) => existsSync(local(`../${from}`)));
  for (const [from, to] of found) copyFileSync(local(`../${from}`), local(to));
  if (existsSync(local("../rojson-brand"))) cpSync(local("../rojson-brand"), local("public/brand"), { recursive: true, filter: (path) => !/(\.git|\.md)$/.test(path) });
  const read = (language, file) => readFileSync(local(`../rojson/examples/${language}/${file}`), "utf8").trimEnd();
  const examples = Object.fromEntries(Object.entries(EXAMPLES).map(([language, files]) =>
    [language, Object.fromEntries(files.map((file) => [file, read(language, file)]))]));
  examples.compose = read("php", "compose.yaml");
  writeFileSync(local("content/quickstart.json"), `${JSON.stringify(examples, null, 1)}\n`);
  console.log(`${found.length} files and the examples copied from the other repositories`);
} else {
  console.log("the rojson folder was not found next to this one: using the copies in this folder");
}
