import Paragraph from "../../../components/Paragraph";
import Quickstart from "../../../components/Quickstart";
import StructuredData from "../../../components/StructuredData";
import examples from "../../../content/quickstart.json";
import { CPP, DART, DOTNET, GO, JAVA, JAVASCRIPT, PHP, PYTHON, RUBY, RUST, SWIFT } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("quickstart", "/quickstart");

const TEST = `curl http://localhost:8000/orders

curl -H "Accept: application/vnd.rojson" http://localhost:8000/orders -o orders.rojson

rojson convert orders.rojson orders.json`;

/** Files of each language, as [title, code, [place, command]]. */
function languages(labels) {
  const files = (id, paths, setup) => paths.map((path) => [path.split("/shop/").at(-1).replace("Sources/Client/", ""), examples[id][path], setup]);
  const start = ["Terminal", "docker compose up --build"];
  const compose = (id, paths) => [...files(id, ["Dockerfile"], start), ["compose.yaml", examples.compose, start], ...files(id, paths, start)];
  const runClient = (id, paths) => files(id, ["Dockerfile", ...paths], ["Terminal", `docker build -t shop-${id} . && docker run --rm --network host shop-${id}`]);
  return [
    {
      id: "php", name: "PHP", page: "/php",
      install: [["Composer", PHP.install], [labels.extension, PHP.pie], [labels.image, PHP.image]],
      server: [["public/index.php", examples.php["public/index.php"]], ["Laravel, routes/api.php", examples.php["laravel.php"]]],
      client: files("php", ["client.php"], ["Terminal", "php client.php"]),
      docker: compose("php", ["composer.json", "apache.conf"]),
    },
    {
      id: "python", name: "Python", page: "/python",
      install: [["pip", PYTHON.install], ["uv", PYTHON.uv], ["Poetry", PYTHON.poetry]],
      server: files("python", ["server.py"]),
      client: files("python", ["client.py"], ["Terminal", "python client.py"]),
      docker: compose("python", ["requirements.txt"]),
    },
    {
      id: "javascript", name: "Node.js", page: "/javascript",
      install: [["npm", JAVASCRIPT.install], ["pnpm", JAVASCRIPT.pnpm], ["Yarn", JAVASCRIPT.yarn], [labels.browser, JAVASCRIPT.browser]],
      server: files("javascript", ["server.js"]),
      client: files("javascript", ["client.js"], ["Terminal", "node client.js"]),
      docker: compose("javascript", ["package.json"]),
    },
    {
      id: "typescript", name: "TypeScript", page: "/javascript", package: "javascript",
      install: [[labels.typesIncluded, JAVASCRIPT.install], ["pnpm", JAVASCRIPT.pnpm], ["Yarn", JAVASCRIPT.yarn]],
      server: files("typescript", ["order.ts", "server.ts"]),
      client: files("typescript", ["client.ts"], ["Terminal", "node client.ts"]),
      docker: compose("typescript", ["package.json", "tsconfig.json"]),
    },
    {
      id: "java", name: "Java", page: "/java",
      install: [["Maven", JAVA.install], ["Gradle", JAVA.gradle]],
      server: files("java", ["src/main/java/shop/Order.java", "src/main/java/shop/Server.java"]),
      client: files("java", ["src/main/java/shop/Client.java"], ["Terminal", "mvn compile exec:java -Dexec.mainClass=shop.Client"]),
      docker: compose("java", ["pom.xml", "src/main/resources/application.properties"]),
    },
    {
      id: "kotlin", name: "Kotlin", page: "/java", package: "java",
      install: [["Gradle", JAVA.gradle], ["Maven", JAVA.install]],
      server: files("kotlin", ["src/main/kotlin/shop/Order.kt", "src/main/kotlin/shop/Server.kt"]),
      client: files("kotlin", ["src/main/kotlin/shop/Client.kt"], ["Terminal", "gradle client"]),
      docker: compose("kotlin", ["build.gradle.kts", "settings.gradle.kts"]),
    },
    {
      id: "dotnet", name: ".NET", page: "/dotnet",
      install: [["dotnet", DOTNET.install], [labels.project, DOTNET.project]],
      server: files("dotnet", ["Program.cs"]),
      client: files("dotnet", ["client.cs"], ["Terminal", "dotnet run --file client.cs"]),
      docker: compose("dotnet", ["shop.csproj"]),
    },
    {
      id: "go", name: "Go", page: "/go",
      install: [["go", GO.install]],
      server: files("go", ["server/main.go"]),
      client: files("go", ["client/main.go"], ["Terminal", "go run ./client"]),
      docker: compose("go", ["go.mod"]),
    },
    {
      id: "ruby", name: "Ruby", page: "/ruby",
      install: [["Bundler", RUBY.install], ["gem", RUBY.gem]],
      server: [...files("ruby", ["server.rb"]), ["Rails", examples.ruby["rails.rb"]]],
      client: files("ruby", ["client.rb"], ["Terminal", "bundle exec ruby client.rb"]),
      docker: compose("ruby", ["Gemfile", "config.ru", "puma.rb"]),
    },
    {
      id: "dart", name: "Dart", page: "/dart",
      install: [["Flutter", DART.flutter], ["Dart", DART.install]],
      server: files("dart", ["bin/server.dart"]),
      client: files("dart", ["bin/client.dart"], ["Terminal", "dart run bin/client.dart"]),
      docker: compose("dart", ["pubspec.yaml"]),
    },
    {
      id: "swift", name: "Swift", page: "/swift",
      install: [["Package.swift", SWIFT.install], [labels.xcode, SWIFT.xcode]],
      client: files("swift", ["Sources/Client/Order.swift", "Sources/Client/Shop.swift", "Sources/Client/main.swift"], ["Terminal", "swift run Client"]),
      docker: runClient("swift", ["Package.swift"]),
    },
    {
      id: "cpp", name: "C++", page: "/cpp",
      install: [["Conan, conanfile.txt", CPP.conan], ["vcpkg", CPP.vcpkg], ["CMake", CPP.cmake]],
      client: [[labels.libcurl, examples.cpp["client.cpp"]]],
      docker: runClient("cpp", ["conanfile.txt", "CMakeLists.txt"]),
    },
    {
      id: "rust", name: "Rust", page: "/languages#rust",
      install: [["Cargo", RUST.install], ["Cargo.toml", RUST.manifest]],
      server: files("rust", ["src/main.rs"]),
      client: files("rust", ["src/bin/client.rs"], ["Terminal", "cargo run --bin client"]),
      docker: compose("rust", ["Cargo.toml"]),
    },
  ];
}

export default async function QuickstartPage({ params }) {
  const { lang, t } = await pageTexts(params, "quickstart");
  return (
    <>
      <StructuredData lang={lang} page="quickstart" t={t} />
      <section>
        <h1>{t.heading}</h1>
        <Paragraph className="intro">{t.intro}</Paragraph>
        <Paragraph>{t.accept}</Paragraph>
      </section>
      <Quickstart t={t} languages={languages(t.labels)} test={TEST} />
    </>
  );
}
