import { CDN, PACKAGES as P, VERSION } from "./links.mjs";

const [GROUP, ARTIFACT] = P.java.name.split(":");

export const PYTHON = {
  install: `pip install ${P.python.name}`,
  uv: `uv add ${P.python.name}`,
  poetry: `poetry add ${P.python.name}`,
  start: `import rojson

data = rojson.dumps(orders)
orders = rojson.loads(data)

ids = rojson.loads(data, fields=["id"])
table = rojson.loads_columns(data)`,
  usage: `import rojson

orders = [
    {"id": 1, "customer": {"name": "Kelly"}, "total": 59.9},
    {"id": 2, "customer": {"name": "Lucas"}, "total": 12.5},
]

data = rojson.dumps(orders)
assert rojson.loads(data) == orders`,
  fields: `assert rojson.loads(data, fields=["id"]) == [{"id": 1}, {"id": 2}]`,
  columns: `import pandas as pd

table = pd.DataFrame(rojson.loads_columns(data, fields=["id", "total"]))`,
  files: `with open("orders.rojson", "wb") as f:
    rojson.dump(orders, f)

with open("orders.rojson", "rb") as f:
    orders = rojson.load(f)`,
  defaultOption: `from decimal import Decimal

rojson.dumps({"total": Decimal("59.90")}, default=str)`,
  encoderClass: `class SetEncoder(rojson.ROJSONEncoder):
    def default(self, o):
        if isinstance(o, set):
            return sorted(o)
        return super().default(o)

rojson.dumps({"tags": {"new", "vip"}}, cls=SetEncoder)`,
  terminal: `rojson convert data.json data.rojson
rojson convert data.rojson restored.json
rojson convert events.jsonl events.rojson
rojson inspect data.rojson
rojson get data.rojson "/0/customer/name"
rojson schema data.rojson
rojson diff data.json data.rojson`,
  build: `pip install maturin
maturin develop --release
python -m unittest discover tests`,
  hooks: `from decimal import Decimal

data = rojson.dumps({"price": 19.9, "qty": 2})

as_decimal = rojson.loads(data, parse_float=Decimal)
assert as_decimal["price"] == Decimal("19.9")

names = rojson.loads(data, object_hook=lambda d: list(d))
assert names == ["price", "qty"]`,
  types: `from datetime import datetime, timezone
from uuid import uuid4

event = {"id": uuid4(), "at": datetime.now(timezone.utc)}
data = rojson.dumps(event)

assert isinstance(rojson.loads(data)["at"], str)
assert rojson.loads(data, typed=True) == event`,
  bytes: `photo = {"name": "a.png", "content": b"\\x89PNG\\r\\n"}

assert rojson.loads(rojson.dumps(photo)) == photo`,
  image: `with open("photo.png", "rb") as f:
    original = f.read()

smaller = rojson.image(original)
lighter = rojson.image(original, quality=85)
data = rojson.dumps({"name": "photo", "image": smaller})`,
  blobs: `stored = {}
product = {"name": "Mug", "photo": bytes(5000)}
data = rojson.pack(product, stored)

cache = rojson.BlobDir("images", max_bytes=100_000_000)
try:
    restored = rojson.unpack(data, cache)
except rojson.MissingBlobs as missing:
    response = rojson.pack_blobs(missing.hashes, stored)
    rojson.add_blobs(response, cache)
    restored = rojson.unpack(data, cache)

assert restored == product`,
  pointer: `doc = {"items": [{"sku": "A-1"}, {"sku": "B-2"}]}

assert rojson.pointer(doc, "/items/1/sku") == "B-2"
assert rojson.pointer(doc, "/items/9/sku", None) is None`,
  diff: `before = {"name": "Kelly", "tags": ["new"]}
after = {"name": "Kelly", "tags": ["new", "vip"]}

changes = rojson.diff(before, after)
assert changes == [{"op": "add", "path": "/tags/1", "value": "vip"}]
assert rojson.patch(before, changes) == after`,
  merge: `profile = {"name": "Kelly", "phone": "1234", "state": "CA"}

updated = rojson.merge_patch(profile, {"state": "NY", "phone": None})
assert updated == {"name": "Kelly", "state": "NY"}
assert rojson.merge_diff(profile, updated) == {"phone": None, "state": "NY"}`,
  stream: `with open("events.rojson", "ab") as f:
    with rojson.StreamWriter(f, batch=500) as w:
        for i in range(2000):
            w.write({"id": i, "type": "click"})

with open("events.rojson", "rb") as f:
    total = sum(1 for event in rojson.StreamReader(f))`,
  schema: `data = rojson.dumps([{"id": 1, "day": "2026-12-30"}])

fields = rojson.schema(data)["items"]["properties"]
assert fields == {
    "id": {"type": "integer"},
    "day": {"type": "string", "format": "date"},
}`,
};

export const JAVASCRIPT = {
  install: `npm install ${P.javascript.name}`,
  pnpm: `pnpm add ${P.javascript.name}`,
  yarn: `yarn add ${P.javascript.name}`,
  browser: `<script type="module">
  import ROJSON from "${CDN}";
</script>`,
  start: `import ROJSON from "${P.javascript.name}";

const bytes = ROJSON.stringify(orders);
const restored = ROJSON.parse(bytes);

const ids = ROJSON.parse(bytes, null, { fields: ["id"] });`,
  send: `await fetch("/orders", {
  method: "POST",
  headers: { "Content-Type": "application/vnd.rojson" },
  body: await ROJSON.stringifyAsync(orders),
});`,
  receive: `const response = await fetch("/orders");
const orders = ROJSON.parse(await response.arrayBuffer());`,
  hooks: `const bytes = ROJSON.stringify({ price: 19.9, password: "x" },
  (key, value) => (key === "password" ? undefined : value));

const doubled = ROJSON.parse(bytes, (key, value) =>
  typeof value === "number" ? value * 2 : value);`,
  types: `const event = { at: new Date(), total: 2n ** 70n };
const bytes = ROJSON.stringify(event);

const { at, total } = ROJSON.parse(bytes, null, { typed: true });
console.log(at instanceof Date, total === 2n ** 70n);`,
  bytes: `const photo = { name: "a.png", content: Uint8Array.of(137, 80, 78, 71) };

const { content } = ROJSON.parse(ROJSON.stringify(photo));
console.log(content instanceof Uint8Array);`,
  blobs: `const stored = new Map();
const product = { name: "Mug", photo: new Uint8Array(5000) };
const bytes = await ROJSON.pack(product, stored);

const cache = new Map();
let restored;
try {
  restored = await ROJSON.unpack(bytes, cache);
} catch (e) {
  if (!e.hashes) throw e;
  const response = await ROJSON.packBlobs(e.hashes, stored);
  await ROJSON.addBlobs(response, cache);
  restored = await ROJSON.unpack(bytes, cache);
}`,
  pointer: `const doc = { items: [{ sku: "A-1" }, { sku: "B-2" }] };

const sku = ROJSON.pointer(doc, "/items/1/sku");
const absent = ROJSON.pointer(doc, "/items/9/sku", null);`,
  diff: `const before = { name: "Kelly", tags: ["new"] };
const after = { name: "Kelly", tags: ["new", "vip"] };

const changes = ROJSON.diff(before, after);
console.log(ROJSON.equals(ROJSON.patch(before, changes), after));`,
  merge: `const profile = { name: "Kelly", phone: "1234", state: "CA" };

const updated = ROJSON.mergePatch(profile, { state: "NY", phone: null });
const changes = ROJSON.mergeDiff(profile, updated);`,
  stream: `const output = new ROJSON.StreamWriter();
const blocks = [
  output.write([{ id: 1 }, { id: 2 }]),
  output.write([{ id: 3 }]),
];

for await (const event of ROJSON.readStream(blocks)) {
  console.log(event.id);
}`,
};

export const RUST = {
  install: `cargo add ${P.rust.name}`,
  manifest: `[dependencies]
${P.rust.name} = "${VERSION}"`,
  usage: `use rojson::{dumps, loads, Builder, Document, Options, Value};

let data = Value::List(vec![Value::Int(7), Value::Text("größe".into())]);
let bytes = dumps(&data)?;
assert_eq!(loads(&bytes)?, data);`,
  builder: `let mut builder = Builder::default();
let items = builder.list(2);
for (id, name) in [(1, "Kelly"), (2, "Lucas")] {
    let mut row = items.object(2);
    row.field("id").int(id);
    row.field("name").text(name);
}
let bytes = builder.finish(true)?;`,
  columns: `let options = Options::default();
let doc = Document::open(&bytes, &options)?;
let root = doc.root(&options)?;`,
};

export const PHP = {
  pie: `pie install ${P.extension.name}`,
  image: `docker pull ${P.docker.name}:8.4-fpm`,
  extension: `cd packages/php-ext
phpize
./configure
make
sudo make install

echo "extension=rojson" | sudo tee "$(php-config --ini-dir)/rojson.ini"
php -m | grep rojson`,
  docker: `cd packages/php-ext/docker
docker compose run --rm --build php
PHP_VERSION=8.3 docker compose run --rm --build php
docker compose run --rm php data.json`,
  install: `composer require ${P.php.name}`,
  start: `$bytes = rojson_encode($orders);
$orders = rojson_decode($bytes);

$ids = rojson_decode($bytes, true, fields: ['id']);`,
  usage: `$orders = [
    ['id' => 1, 'customer' => ['name' => 'Kelly'], 'total' => 59.9],
    ['id' => 2, 'customer' => ['name' => 'Lucas'], 'total' => 12.5],
];
file_put_contents('orders.rojson', rojson_encode($orders));

$bytes = file_get_contents('orders.rojson');
$objects = rojson_decode($bytes);
$arrays = rojson_decode($bytes, true);

echo $objects[0]->customer->name;
echo $arrays[1]['total'];`,
  fields: `$ids = rojson_decode($bytes, true, fields: ['id']);`,
  respond: `header('Content-Type: ' . \\Rojson\\Rojson::CONTENT_TYPE);
echo rojson_encode($orders);`,
  receive: `$orders = rojson_decode(file_get_contents('php://input'), true);`,
  laravel: `return response(rojson_encode(Order::all()))
    ->header('Content-Type', \\Rojson\\Rojson::CONTENT_TYPE);`,
  bytes: `use Rojson\\Bytes;

$bytes = rojson_encode(['name' => 'photo', 'image' => new Bytes(file_get_contents('photo.png'))]);

$restored = rojson_decode($bytes);
file_put_contents('copy.png', $restored->image);`,
  stream: `use Rojson\\Rojson;

$f = fopen('events.rojson', 'wb');
Rojson::writeStream($f, (function () {
    for ($i = 0; $i < 2000; $i++) {
        yield ['id' => $i, 'type' => 'click'];
    }
})());
fclose($f);

foreach (Rojson::readStream(fopen('events.rojson', 'rb')) as $event) {
    $last = $event->id;
}`,
};

export const JAVA = {
  install: `<dependency>
  <groupId>${GROUP}</groupId>
  <artifactId>${ARTIFACT}</artifactId>
  <version>${VERSION}</version>
</dependency>`,
  gradle: `implementation("${P.java.name}:${VERSION}")`,
  start: `byte[] bytes = Rojson.encode(orders);
List<Order> restored = Rojson.decodeList(bytes, Order.class);

Object ids = Rojson.reader().fields("id").decode(bytes);`,
  usage: `import org.rojson.Rojson;

record Customer(String name) {}
record Order(long id, Customer customer, BigDecimal total, Instant createdAt) {}

List<Order> orders = List.of(
    new Order(1, new Customer("Kelly"), new BigDecimal("59.90"), Instant.now()),
    new Order(2, new Customer("Lucas"), new BigDecimal("12.50"), Instant.now()));

byte[] bytes = Rojson.encode(orders);
List<Order> restored = Rojson.decodeList(bytes, Order.class);`,
  untyped: `List<?> list = (List<?>) Rojson.decode(bytes);
Map<?, ?> first = (Map<?, ?>) list.get(0);
long id = (Long) first.get("id");`,
  options: `Object ids = Rojson.reader()
    .fields("id")
    .maxValues(1_000_000)
    .maxBytes(50_000_000)
    .decode(bytes);`,
  stream: `record Event(int id, String type) {}

try (var w = Rojson.streamWriter(Files.newOutputStream(Path.of("events.rojson")), false)) {
    for (int i = 0; i < 2000; i++) {
        w.write(new Event(i, "click"));
    }
}

try (var in = new BufferedInputStream(Files.newInputStream(Path.of("events.rojson")))) {
    Iterator<Event> events = Rojson.reader().stream(in, Event.class);
    while (events.hasNext()) {
        System.out.println(events.next().id());
    }
}`,
};

export const DOTNET = {
  install: `dotnet add package ${P.dotnet.name}`,
  project: `<PackageReference Include="${P.dotnet.name}" Version="${VERSION}" />`,
  start: `byte[] bytes = RojsonSerializer.Serialize(orders);
var restored = RojsonSerializer.Deserialize<List<Order>>(bytes);

var ids = RojsonSerializer.Deserialize(bytes,
    new() { Fields = ["Id"] });`,
  usage: `using Rojson;

var orders = new List<Order>
{
    new(1, new("Kelly"), 59.90m, DateTimeOffset.Now),
    new(2, new("Lucas"), 12.50m, DateTimeOffset.Now),
};

byte[] bytes = RojsonSerializer.Serialize(orders);
var restored = RojsonSerializer.Deserialize<List<Order>>(bytes)!;

record Customer(string Name);
record Order(long Id, Customer Customer, decimal Total, DateTimeOffset CreatedAt);`,
  http: `app.MapGet("/orders", () => Results.Bytes(
    RojsonSerializer.Serialize(orders, new() { CamelCase = true }),
    RojsonSerializer.ContentType));`,
  untyped: `var list = (List<object?>)RojsonSerializer.Deserialize(bytes)!;
var first = (Dictionary<string, object?>)list[0]!;
Console.WriteLine(first["Id"]);`,
  stream: `using (var f = File.Create("events.rojson"))
{
    RojsonSerializer.WriteStream(f, Enumerable.Range(0, 2000).Select(i => new { Id = i, Type = "click" }));
}

using (var f = File.OpenRead("events.rojson"))
{
    foreach (var item in RojsonSerializer.ReadStream<Event>(f)) Console.WriteLine(item!.Id);
}

record Event(int Id, string Type);`,
};

export const GO = {
  install: `go get ${P.go.name}`,
  start: `data, err := rojson.Marshal(orders)

var restored []Order
err = rojson.Unmarshal(data, &restored)

var ids []struct{ ID int64 \`json:"id"\` }
err = rojson.Unmarshal(data, &ids, rojson.Fields("id"))`,
  usage: `package main

import (
	"fmt"
	"log"

	"${P.go.name}"
)

type Customer struct {
	Name string \`json:"name"\`
}

type Order struct {
	ID       int64    \`json:"id"\`
	Customer Customer \`json:"customer"\`
	Total    float64  \`json:"total"\`
}

func main() {
	orders := []Order{
		{ID: 1, Customer: Customer{"Kelly"}, Total: 59.9},
		{ID: 2, Customer: Customer{"Lucas"}, Total: 12.5},
	}
	data, err := rojson.Marshal(orders)
	if err != nil {
		log.Fatal(err)
	}
	var restored []Order
	if err := rojson.Unmarshal(data, &restored); err != nil {
		log.Fatal(err)
	}
	fmt.Println(restored[0].Customer.Name)
}`,
  untyped: `var document any
if err := rojson.Unmarshal(data, &document); err != nil {
	log.Fatal(err)
}
first := document.([]any)[0].(map[string]any)
fmt.Println(first["id"])`,
  stream: `file, err := os.Create("events.rojson")
if err != nil {
	log.Fatal(err)
}
writer := rojson.NewStreamWriter(file)
for i := range 2000 {
	if err := writer.Write(Event{ID: i, Type: "click"}); err != nil {
		log.Fatal(err)
	}
}
if err := errors.Join(writer.Flush(), file.Close()); err != nil {
	log.Fatal(err)
}

file, err = os.Open("events.rojson")
if err != nil {
	log.Fatal(err)
}
defer file.Close()
for event, err := range rojson.ReadStream[Event](file) {
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(event.ID)
}`,
};

export const RUBY = {
  install: `bundle add ${P.ruby.name}`,
  gem: `gem install ${P.ruby.name}`,
  start: `bytes = ROJSON.generate(orders)
orders = ROJSON.parse(bytes, symbolize_names: true)

ids = ROJSON.parse(bytes, fields: ["id"])`,
  usage: `require "rojson"

orders = [
  { id: 1, customer: { name: "Kelly" }, total: 59.9 },
  { id: 2, customer: { name: "Lucas" }, total: 12.5 }
]

bytes = ROJSON.generate(orders)
restored = ROJSON.parse(bytes, symbolize_names: true)
puts restored.first[:customer][:name]`,
  files: `File.binwrite("orders.rojson", ROJSON.generate(orders))
orders = ROJSON.load_file("orders.rojson", symbolize_names: true)`,
  stream: `File.open("events.rojson", "wb") do |file|
  ROJSON::StreamWriter.open(file) do |writer|
    2000.times { |i| writer << { id: i, type: "click" } }
  end
end

File.open("events.rojson", "rb") do |file|
  ROJSON::StreamReader.new(file).each { |event| puts event["id"] }
end`,
};

export const DART = {
  install: `dart pub add ${P.dart.name}`,
  flutter: `flutter pub add ${P.dart.name}`,
  start: `final bytes = rojson.encode(orders);
final restored = rojson.decodeList(bytes, Order.fromJson);

final ids = rojson.decode(bytes, fields: ['id']);`,
  usage: `import 'package:rojson/rojson.dart';

class Order {
  Order(this.id, this.customer);
  Order.fromJson(Map<String, dynamic> json) : this(json['id'], json['customer']);

  final int id;
  final String customer;

  Map<String, dynamic> toJson() => {'id': id, 'customer': customer};
}

void main() {
  final bytes = rojson.encode([Order(1, 'Kelly'), Order(2, 'Lucas')]);
  final orders = rojson.decodeList(bytes, Order.fromJson);
  print(orders.first.customer);
}`,
  untyped: `final list = rojson.decode(bytes) as List<dynamic>;
print(list.first['id']);`,
  stream: `import 'dart:io';

import 'package:rojson/rojson.dart';

Future<void> main() async {
  final events = Stream.fromIterable([
    for (var i = 0; i < 2000; i++) {'id': i, 'type': 'click'},
  ]);
  await events
      .transform(RojsonSequenceEncoder<Map<String, Object>>())
      .pipe(File('events.rojson').openWrite());

  final records = File('events.rojson').openRead().transform(RojsonSequenceDecoder());
  await for (final event in records) {
    print(event['id']);
  }
}`,
};

export const CPP = {
  conan: `[requires]
${P.cpp.name}/${VERSION}

[generators]
CMakeDeps
CMakeToolchain`,
  vcpkg: `vcpkg add port ${P.cpp.name}`,
  cmake: `find_package(rojson 0.5 REQUIRED)
target_link_libraries(shop PRIVATE rojson::rojson)`,
  start: `rojson::bytes data = rojson::encode(orders);
auto restored = rojson::decode<std::vector<order>>(data);

rojson::decode_options options;
options.fields = {"id"};
rojson::value ids = rojson::decode(data, options);`,
  usage: `#include <rojson.hpp>

#include <cstdint>
#include <iostream>
#include <string>
#include <vector>

struct order {
    std::int64_t id;
    std::string customer;
};
ROJSON_DEFINE_TYPE(order, id, customer)

int main()
{
    const std::vector<order> orders{{1, "Kelly"}, {2, "Lucas"}};
    const rojson::bytes data = rojson::encode(orders);
    const auto restored = rojson::decode<std::vector<order>>(data);
    std::cout << restored[0].customer << '\\n';
}`,
  untyped: `const rojson::value list = rojson::decode(data);
std::cout << list[0]["id"].get<std::int64_t>() << '\\n';`,
  c: `#include <rojson.h>
#include <stdio.h>

int show(const void *data, size_t size)
{
    rojson_error error;
    rojson_doc *doc = rojson_parse(data, size, NULL, &error);
    if (doc == NULL) {
        fprintf(stderr, "%s\\n", error.message);
        return 1;
    }
    const rojson_value *order = rojson_at(rojson_root(doc), 0);
    const char *customer = rojson_as_string(rojson_get(order, "customer"), NULL);
    puts(customer != NULL ? customer : "no customer");
    rojson_free(doc);
    return 0;
}`,
};

export const SWIFT = {
  install: `dependencies: [
    .package(url: "https://${P.swift.name}", from: "${VERSION}"),
],
targets: [
    .executableTarget(name: "Shop", dependencies: [
        .product(name: "Rojson", package: "rojson-swift"),
    ]),
]`,
  xcode: `https://${P.swift.name}`,
  start: `let bytes = try RojsonEncoder().encode(orders)
let restored = try RojsonDecoder().decode([Order].self, from: bytes)

let ids = try RojsonDecoder(fields: ["id"])
    .decode(RojsonValue.self, from: bytes)`,
  usage: `import Rojson

struct Order: Codable {
    let id: Int
    let customer: String
}

let orders = [Order(id: 1, customer: "Kelly"), Order(id: 2, customer: "Lucas")]
let bytes = try RojsonEncoder().encode(orders)
let restored = try RojsonDecoder().decode([Order].self, from: bytes)
print(restored[0].customer)`,
  untyped: `let list = try RojsonDecoder().decode(RojsonValue.self, from: bytes)
if let id = list[0]?["id"]?.intValue {
    print(id)
}`,
  stream: `import Foundation
import Rojson

struct Event: Codable {
    let id: Int
    let type: String
}

let destination = URL(fileURLWithPath: "events.rojson")
try Data().write(to: destination)

let output = try FileHandle(forWritingTo: destination)
let writer = try RojsonStreamWriter(file: output)
for id in 0..<2000 {
    try writer.write(Event(id: id, type: "click"))
}
try writer.flush()
try output.close()

let input = try FileHandle(forReadingFrom: destination)
let reader = RojsonStreamReader(Event.self, file: input)
while let event = try reader.next() {
    print(event.id)
}`,
};
